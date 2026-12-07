import {
  AutomationRunStatus,
  AutomationStatus
} from "@concert/database";
import { describe, expect, it, vi } from "vitest";
import type {
  LifecycleNotificationInput,
  LifecycleNotificationPort,
  NotificationCreateOutcome
} from "@concert/notifications";
import {
  AutomationExecutionProcessor,
  type AutomationExecutionJobInput
} from "./automation-execution.processor.js";
import type {
  AutomationRunSnapshot,
  AutomationRunWorkerRepositoryPort,
  AutomationTaskSnapshot
} from "./automation-run.repository.js";

const taskId = "550e8400-e29b-41d4-a716-446655440000";
const secondTaskId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";
const runId = "7ba7b810-9dad-41d1-80b4-00c04fd430c8";
const secondRunId = "7ba7b811-9dad-41d1-80b4-00c04fd430c8";
const concertId = "9ba7b810-9dad-41d1-80b4-00c04fd430c8";

class RecordingLifecycleNotifications implements LifecycleNotificationPort {
  readonly events: LifecycleNotificationInput[] = [];
  fail = false;

  async createLifecycleNotification(
    input: LifecycleNotificationInput
  ): Promise<NotificationCreateOutcome> {
    if (this.fail) {
      throw new Error("notification store unavailable");
    }
    this.events.push(input);
    return "created";
  }
}

interface FakeRun extends AutomationRunSnapshot {
  claimVersion: number;
  finishedAt: Date | null;
  result: { mode: "mock"; outcome: "processed" } | null;
  errorCode: string | null;
}

class InMemoryAutomationRunRepository
  implements AutomationRunWorkerRepositoryPort
{
  readonly runs = new Map<string, FakeRun>();
  readonly tasks = new Map<string, AutomationTaskSnapshot>();
  failClaim = false;

  addRun(
    id: string,
    parentTaskId: string,
    status: AutomationRunStatus = AutomationRunStatus.QUEUED
  ): void {
    this.runs.set(id, {
      id,
      taskId: parentTaskId,
      queueJobId: id,
      status,
      claimVersion: 0,
      updatedAt: new Date(0),
      finishedAt: null,
      result: null,
      errorCode: null
    });
  }

  addTask(
    id: string,
    status: AutomationStatus = AutomationStatus.IDLE,
    config: AutomationTaskSnapshot["config"] = null
  ): void {
    this.tasks.set(id, {
      id,
      status,
      config,
      name: `Task ${id}`,
      concertId,
      concertName: "Example Concert"
    });
  }

  async findRun(id: string): Promise<AutomationRunSnapshot | null> {
    const run = this.runs.get(id);
    return run ? { ...run } : null;
  }

  async findTask(id: string): Promise<AutomationTaskSnapshot | null> {
    const task = this.tasks.get(id);
    return task ? { ...task } : null;
  }

  async claimRun(
    id: string,
    parentTaskId: string,
    staleBefore: Date,
    now: Date
  ): Promise<number | null> {
    if (this.failClaim) {
      throw new Error("database claim failed");
    }
    const run = this.runs.get(id);
    if (
      !run ||
      run.taskId !== parentTaskId ||
      (run.status !== AutomationRunStatus.QUEUED &&
        !(
          run.status === AutomationRunStatus.PROCESSING &&
          run.updatedAt < staleBefore
        ))
    ) {
      return null;
    }
    run.status = AutomationRunStatus.PROCESSING;
    run.claimVersion += 1;
    run.updatedAt = now;
    return run.claimVersion;
  }

  async transitionTask(
    id: string,
    currentState: AutomationStatus,
    targetState: AutomationStatus
  ): Promise<boolean> {
    const task = this.tasks.get(id);
    if (!task || task.status !== currentState) {
      return false;
    }
    task.status = targetState;
    return true;
  }

  async markRunSucceeded(
    id: string,
    parentTaskId: string,
    claimVersion: number,
    result: { mode: "mock"; outcome: "processed" },
    finishedAt: Date
  ): Promise<boolean> {
    const run = this.runs.get(id);
    if (
      !run ||
      run.taskId !== parentTaskId ||
      run.status !== AutomationRunStatus.PROCESSING ||
      run.claimVersion !== claimVersion
    ) {
      return false;
    }
    run.status = AutomationRunStatus.SUCCEEDED;
    run.result = result;
    run.finishedAt = finishedAt;
    run.updatedAt = finishedAt;
    return true;
  }

  async requeueRun(
    id: string,
    parentTaskId: string,
    claimVersion: number
  ): Promise<boolean> {
    const run = this.runs.get(id);
    if (
      !run ||
      run.taskId !== parentTaskId ||
      run.status !== AutomationRunStatus.PROCESSING ||
      run.claimVersion !== claimVersion
    ) {
      return false;
    }
    run.status = AutomationRunStatus.QUEUED;
    run.updatedAt = new Date();
    return true;
  }

  async markRunFailed(
    id: string,
    parentTaskId: string,
    claimVersion: number,
    errorCode: string,
    _errorMessage: string,
    finishedAt: Date
  ): Promise<boolean> {
    const run = this.runs.get(id);
    if (
      !run ||
      run.taskId !== parentTaskId ||
      run.claimVersion !== claimVersion ||
      (run.status !== AutomationRunStatus.QUEUED &&
        run.status !== AutomationRunStatus.PROCESSING)
    ) {
      return false;
    }
    run.status = AutomationRunStatus.FAILED;
    run.errorCode = errorCode;
    run.finishedAt = finishedAt;
    run.updatedAt = finishedAt;
    return true;
  }

  async markRunCancelled(
    id: string,
    parentTaskId: string,
    claimVersion: number,
    errorCode: string,
    _errorMessage: string,
    finishedAt: Date
  ): Promise<boolean> {
    const run = this.runs.get(id);
    if (
      !run ||
      run.taskId !== parentTaskId ||
      run.claimVersion !== claimVersion ||
      (run.status !== AutomationRunStatus.QUEUED &&
        run.status !== AutomationRunStatus.PROCESSING)
    ) {
      return false;
    }
    run.status = AutomationRunStatus.CANCELLED;
    run.errorCode = errorCode;
    run.finishedAt = finishedAt;
    run.updatedAt = finishedAt;
    return true;
  }
}

function job(
  currentRunId = runId,
  currentTaskId = taskId,
  attemptsMade = 0,
  attempts = 3
): AutomationExecutionJobInput {
  return {
    id: currentRunId,
    name: "execute-automation-run",
    data: { runId: currentRunId, taskId: currentTaskId },
    attemptsMade,
    attempts
  };
}

function createProcessor(
  repository: AutomationRunWorkerRepositoryPort,
  notifications: LifecycleNotificationPort,
  handler?: (
    task: AutomationTaskSnapshot
  ) => Promise<{ mode: "mock"; outcome: "processed" }>
): AutomationExecutionProcessor {
  return new AutomationExecutionProcessor(repository, handler, notifications);
}

describe("AutomationExecutionProcessor", () => {
  it("moves an eligible task to MONITORING and completes the run with a mock result", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    const processor = createProcessor(repository, notifications);

    const result = await processor.process(job());

    expect(result.outcome).toBe("SUCCEEDED");
    expect(repository.runs.get(runId)).toMatchObject({
      status: AutomationRunStatus.SUCCEEDED,
      result: { mode: "mock", outcome: "processed" }
    });
    expect(repository.runs.get(runId)?.finishedAt).toBeInstanceOf(Date);
    expect(repository.tasks.get(taskId)?.status).toBe(
      AutomationStatus.MONITORING
    );
    expect(notifications.events.map((event) => event.type)).toEqual([
      "TASK_STARTED",
      "RUN_SUCCEEDED"
    ]);
    expect(notifications.events[1]?.runId).toBe(runId);
    expect((await processor.process(job())).outcome).toBe("IGNORED");
    expect(notifications.events).toHaveLength(2);
  });

  it("handles missing and mismatched runs without executing the handler", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    let executions = 0;
    const processor = createProcessor(repository, notifications, async () => {
      executions += 1;
      return { mode: "mock", outcome: "processed" };
    });

    expect((await processor.process(job(secondRunId))).outcome).toBe("IGNORED");
    expect((await processor.process(job(runId, secondTaskId))).outcome).toBe(
      "IGNORED"
    );
    expect(repository.runs.get(runId)?.status).toBe(AutomationRunStatus.FAILED);
    expect(executions).toBe(0);
    expect(notifications.events).toHaveLength(0);
  });

  it("does not execute a terminal run again", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId, AutomationRunStatus.SUCCEEDED);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    let executions = 0;
    const processor = createProcessor(repository, notifications, async () => {
      executions += 1;
      return { mode: "mock", outcome: "processed" };
    });

    expect((await processor.process(job())).outcome).toBe("IGNORED");
    expect(executions).toBe(0);
    expect(notifications.events).toHaveLength(0);
  });

  it("fences an older worker after stale recovery reclaims the run", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    let releaseFirstExecution: () => void = () => {};
    let markFirstExecutionStarted: () => void = () => {};
    const firstExecutionStarted = new Promise<void>((resolve) => {
      markFirstExecutionStarted = resolve;
    });
    const firstExecutionGate = new Promise<void>((resolve) => {
      releaseFirstExecution = resolve;
    });
    const olderWorker = createProcessor(
      repository,
      notifications,
      async () => {
        markFirstExecutionStarted();
        await firstExecutionGate;
        return { mode: "mock", outcome: "processed" };
      }
    );

    const olderResult = olderWorker.process(job());
    await firstExecutionStarted;
    const run = repository.runs.get(runId);
    expect(run?.claimVersion).toBe(1);
    if (!run) {
      throw new Error("Expected the claimed automation run");
    }
    run.updatedAt = new Date(0);

    const recoveredResult = await createProcessor(
      repository,
      notifications
    ).process(job());
    expect(recoveredResult.outcome).toBe("SUCCEEDED");
    const recoveredFinishedAt = run.finishedAt;

    releaseFirstExecution();
    expect((await olderResult).outcome).toBe("IGNORED");
    expect(run).toMatchObject({
      status: AutomationRunStatus.SUCCEEDED,
      claimVersion: 2,
      result: { mode: "mock", outcome: "processed" },
      finishedAt: recoveredFinishedAt
    });
    expect(notifications.events.filter((event) => event.type === "RUN_SUCCEEDED"))
      .toHaveLength(1);
  });

  it("requeues transient failures and succeeds on the next BullMQ attempt", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    let executions = 0;
    const processor = createProcessor(repository, notifications, async () => {
      executions += 1;
      if (executions === 1) {
        throw new Error("temporary mock error");
      }
      return { mode: "mock", outcome: "processed" };
    });

    await expect(processor.process(job(runId, taskId, 0, 3))).rejects.toThrow(
      "Automation execution attempt failed"
    );
    expect(repository.runs.get(runId)?.status).toBe(AutomationRunStatus.QUEUED);

    const result = await processor.process(job(runId, taskId, 1, 3));
    expect(result.outcome).toBe("SUCCEEDED");
    expect(repository.runs.get(runId)?.status).toBe(
      AutomationRunStatus.SUCCEEDED
    );
    expect(notifications.events.map((event) => event.type)).toEqual([
      "TASK_STARTED",
      "RUN_SUCCEEDED"
    ]);
  });

  it("records final failures and transitions the task only through allowed rules", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    const processor = createProcessor(repository, notifications, async () => {
      throw new Error("final mock error");
    });

    await expect(processor.process(job(runId, taskId, 2, 3))).rejects.toThrow(
      "Automation execution failed"
    );
    expect(repository.runs.get(runId)).toMatchObject({
      status: AutomationRunStatus.FAILED,
      errorCode: "EXECUTION_FAILED"
    });
    expect(repository.runs.get(runId)?.finishedAt).toBeInstanceOf(Date);
    expect(repository.tasks.get(taskId)?.status).toBe(AutomationStatus.FAILED);
    expect(notifications.events.filter((event) => event.type === "RUN_FAILED"))
      .toHaveLength(1);
    await processor.recordFinalFailure(
      { runId, taskId },
      new Error("duplicate final failure callback")
    );
    expect(notifications.events.filter((event) => event.type === "RUN_FAILED"))
      .toHaveLength(1);
  });

  it("leaves a run queued when the database claim update fails and continues with later jobs", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addRun(secondRunId, secondTaskId);
    repository.addTask(taskId);
    repository.addTask(secondTaskId);
    const notifications = new RecordingLifecycleNotifications();
    const processor = createProcessor(repository, notifications);
    repository.failClaim = true;

    await expect(processor.process(job())).rejects.toThrow("database claim failed");
    expect(repository.runs.get(runId)?.status).toBe(AutomationRunStatus.QUEUED);

    repository.failClaim = false;
    const nextResult = await processor.process(
      job(secondRunId, secondTaskId)
    );
    expect(nextResult.outcome).toBe("SUCCEEDED");
  });

  it("does not let notification storage failure affect a successful run", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId);
    const notifications = new RecordingLifecycleNotifications();
    notifications.fail = true;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const result = await createProcessor(repository, notifications).process(
        job()
      );
      expect(result.outcome).toBe("SUCCEEDED");
      expect(repository.runs.get(runId)?.status).toBe(
        AutomationRunStatus.SUCCEEDED
      );
      expect(errorSpy).toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("does not transition an ineligible task and cancels its queued run", async () => {
    const repository = new InMemoryAutomationRunRepository();
    repository.addRun(runId, taskId);
    repository.addTask(taskId, AutomationStatus.PAUSED);
    const notifications = new RecordingLifecycleNotifications();
    const processor = createProcessor(repository, notifications);

    expect((await processor.process(job())).outcome).toBe("IGNORED");
    expect(repository.runs.get(runId)?.status).toBe(
      AutomationRunStatus.CANCELLED
    );
    expect(repository.tasks.get(taskId)?.status).toBe(AutomationStatus.PAUSED);
  });
});
