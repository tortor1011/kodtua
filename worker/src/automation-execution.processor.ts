import {
  AutomationRunStatus,
  AutomationStatus
} from "@concert/database";
import {
  AUTOMATION_EXECUTION_JOB_NAME,
  automationExecutionJobPayloadSchema,
  canTransitionTask,
  mockAutomationExecutionResultSchema,
  terminalTaskStates,
  type AutomationExecutionJobPayload,
  type AutomationExecutionJobResult,
  type MockAutomationExecutionResult
} from "@concert/shared";
import { sanitizeRedisError } from "@concert/queue";
import {
  NotificationService,
  safelyCreateLifecycleNotification,
  type LifecycleNotificationPort
} from "@concert/notifications";
import {
  AutomationRunWorkerRepository,
  isTerminalRunStatus,
  type AutomationRunWorkerRepositoryPort,
  type AutomationTaskSnapshot
} from "./automation-run.repository.js";

export interface AutomationExecutionJobInput {
  id?: string;
  name: string;
  data: unknown;
  attemptsMade: number;
  attempts: number;
}

export type MockAutomationHandler = (
  task: AutomationTaskSnapshot
) => Promise<MockAutomationExecutionResult>;

const staleRunThresholdMs = 20_000;
const startableTaskStates: readonly AutomationStatus[] = [
  AutomationStatus.IDLE,
  AutomationStatus.SCHEDULED
];

export function sanitizeWorkerError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return sanitizeRedisError(message).replace(
    /postgres(?:ql)?:\/\/[^\s]+/gi,
    "postgresql://[redacted]"
  );
}

export async function executeMockAutomation(
  _task: AutomationTaskSnapshot
): Promise<MockAutomationExecutionResult> {
  return mockAutomationExecutionResultSchema.parse({
    mode: "mock",
    outcome: "processed"
  });
}

export class AutomationExecutionProcessor {
  constructor(
    private readonly repository: AutomationRunWorkerRepositoryPort =
      new AutomationRunWorkerRepository(),
    private readonly handler: MockAutomationHandler = executeMockAutomation,
    private readonly notifications: LifecycleNotificationPort =
      new NotificationService()
  ) {}

  async process(
    job: AutomationExecutionJobInput
  ): Promise<AutomationExecutionJobResult> {
    if (job.name !== AUTOMATION_EXECUTION_JOB_NAME) {
      throw new Error(`Unsupported automation job name "${job.name}"`);
    }

    const payload = automationExecutionJobPayloadSchema.parse(job.data);
    const run = await this.repository.findRun(payload.runId);
    if (!run) {
      return this.ignored(payload);
    }
    if (run.taskId !== payload.taskId) {
      await this.failRun(
        run.id,
        run.taskId,
        run.claimVersion,
        "JOB_TASK_MISMATCH"
      );
      return this.ignored(payload);
    }
    if (isTerminalRunStatus(run.status)) {
      return this.ignored(payload);
    }

    const now = new Date();
    const staleBefore = new Date(now.getTime() - staleRunThresholdMs);
    if (
      run.status === AutomationRunStatus.PROCESSING &&
      run.updatedAt.getTime() >= staleBefore.getTime()
    ) {
      return this.ignored(payload);
    }
    if (run.status !== AutomationRunStatus.QUEUED &&
      run.status !== AutomationRunStatus.PROCESSING) {
      return this.ignored(payload);
    }

    const claimVersion = await this.repository.claimRun(
      payload.runId,
      payload.taskId,
      staleBefore,
      now
    );
    if (claimVersion === null) {
      return this.ignored(payload);
    }

    let task = await this.repository.findTask(payload.taskId);
    if (!task) {
      await this.failRun(
        payload.runId,
        payload.taskId,
        claimVersion,
        "TASK_NOT_FOUND"
      );
      return this.ignored(payload);
    }
    if (!this.isValidConfiguration(task.config)) {
      const failed = await this.failRun(
        payload.runId,
        payload.taskId,
        claimVersion,
        "INVALID_AUTOMATION_CONFIG"
      );
      if (failed) {
        await this.failTaskIfAllowed(task);
        await this.notifyRun("RUN_FAILED", task, payload.runId);
      }
      return this.ignored(payload);
    }

    if (task.status !== AutomationStatus.MONITORING) {
      if (
        !startableTaskStates.includes(task.status) ||
        !canTransitionTask(task.status, AutomationStatus.MONITORING)
      ) {
        await this.cancelRun(
          payload.runId,
          payload.taskId,
          claimVersion,
          "TASK_NOT_ELIGIBLE"
        );
        return this.ignored(payload);
      }
      const transitioned = await this.repository.transitionTask(
        task.id,
        task.status,
        AutomationStatus.MONITORING
      );
      if (transitioned) {
        task = { ...task, status: AutomationStatus.MONITORING };
        await safelyCreateLifecycleNotification(this.notifications, {
          type: "TASK_STARTED",
          taskId: task.id,
          taskName: task.name,
          concertId: task.concertId,
          concertName: task.concertName,
          runId: payload.runId,
          eventId: payload.runId
        });
      } else {
        const latestTask = await this.repository.findTask(payload.taskId);
        if (!latestTask || latestTask.status !== AutomationStatus.MONITORING) {
          await this.cancelRun(
            payload.runId,
            payload.taskId,
            claimVersion,
            "TASK_STATE_CHANGED"
          );
          return this.ignored(payload);
        }
        task = latestTask;
      }
    }

    let result: MockAutomationExecutionResult;
    try {
      result = mockAutomationExecutionResultSchema.parse(
        await this.handler(task)
      );
    } catch (error: unknown) {
      const safeMessage = sanitizeWorkerError(error);
      console.error(
        `[worker] automation handler failed runId=${payload.runId} error=${safeMessage}`
      );

      const finalAttempt = job.attemptsMade + 1 >= Math.max(1, job.attempts);
      if (!finalAttempt) {
        await this.repository.requeueRun(
          payload.runId,
          payload.taskId,
          claimVersion
        );
        throw new Error("Automation execution attempt failed");
      }

      const failed = await this.failRun(
        payload.runId,
        payload.taskId,
        claimVersion,
        "EXECUTION_FAILED"
      );
      if (failed) {
        await this.failTaskIfAllowed(task);
        await this.notifyRun("RUN_FAILED", task, payload.runId);
      }
      throw new Error("Automation execution failed");
    }

    const finishedAt = new Date();
    const succeeded = await this.repository.markRunSucceeded(
      payload.runId,
      payload.taskId,
      claimVersion,
      result,
      finishedAt
    );
    if (!succeeded) {
      return this.ignored(payload);
    }
    await this.notifyRun("RUN_SUCCEEDED", task, payload.runId);
    return { ...payload, outcome: "SUCCEEDED" };
  }

  async recordFinalFailure(
    payload: AutomationExecutionJobPayload,
    error: unknown
  ): Promise<void> {
    const run = await this.repository.findRun(payload.runId);
    if (!run || run.taskId !== payload.taskId || isTerminalRunStatus(run.status)) {
      return;
    }
    const failed = await this.failRun(
      run.id,
      run.taskId,
      run.claimVersion,
      "WORKER_PROCESSING_FAILED"
    );
    if (!failed) {
      return;
    }
    const task = await this.repository.findTask(run.taskId);
    if (task) {
      await this.failTaskIfAllowed(task);
      await this.notifyRun("RUN_FAILED", task, payload.runId);
    }
    console.error(
      `[worker] final automation job failure runId=${run.id} error=${sanitizeWorkerError(error)}`
    );
  }

  private isValidConfiguration(config: unknown): boolean {
    return (
      config === null ||
      (typeof config === "object" && config !== null && !Array.isArray(config))
    );
  }

  private async failRun(
    runId: string,
    taskId: string,
    claimVersion: number,
    errorCode: string
  ): Promise<boolean> {
    return this.repository.markRunFailed(
      runId,
      taskId,
      claimVersion,
      errorCode,
      "Automation execution failed",
      new Date()
    );
  }

  private async cancelRun(
    runId: string,
    taskId: string,
    claimVersion: number,
    errorCode: string
  ): Promise<void> {
    await this.repository.markRunCancelled(
      runId,
      taskId,
      claimVersion,
      errorCode,
      "Automation task is not eligible to execute",
      new Date()
    );
  }

  private async failTaskIfAllowed(task: AutomationTaskSnapshot): Promise<void> {
    if (
      terminalTaskStates.includes(task.status) ||
      !canTransitionTask(task.status, AutomationStatus.FAILED)
    ) {
      return;
    }
    await this.repository.transitionTask(
      task.id,
      task.status,
      AutomationStatus.FAILED
    );
  }

  private notifyRun(
    type: "RUN_SUCCEEDED" | "RUN_FAILED",
    task: AutomationTaskSnapshot,
    runId: string
  ): Promise<void> {
    return safelyCreateLifecycleNotification(this.notifications, {
      type,
      taskId: task.id,
      taskName: task.name,
      concertId: task.concertId,
      concertName: task.concertName,
      runId,
      eventId: runId
    });
  }

  private ignored(
    payload: AutomationExecutionJobPayload
  ): AutomationExecutionJobResult {
    return { ...payload, outcome: "IGNORED" };
  }
}
