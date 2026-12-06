import { randomUUID } from "node:crypto";
import {
  AutomationRunStatus,
  AutomationStatus
} from "@concert/database";
import {
  mockAutomationExecutionResultSchema,
  type AutomationExecutionJobPayload
} from "@concert/shared";
import { ApiError, sanitizeErrorMessage } from "../../lib/errors.js";
import { buildPaginationMeta } from "../../lib/response.js";
import type { PaginationMeta } from "../../types/api.js";
import type { AutomationTaskRepositoryPort } from "../automation-tasks/automation-task.repository.js";
import {
  AutomationTaskRepository
} from "../automation-tasks/automation-task.repository.js";
import {
  AutomationRunRepository,
  type AutomationRunDetails,
  type AutomationRunRepositoryPort
} from "./automation-run.repository.js";
import type { ListAutomationRunsQuery } from "./automation-run.schema.js";
import { enqueueAutomationExecutionJob } from "@concert/queue";

export interface AutomationExecutionEnqueuer {
  enqueue(payload: AutomationExecutionJobPayload): Promise<{ id?: string }>;
}

export interface ListedAutomationRuns {
  runs: AutomationRunDetails[];
  meta: PaginationMeta;
}

const defaultEnqueuer: AutomationExecutionEnqueuer = {
  enqueue: enqueueAutomationExecutionJob
};

const eligibleTaskStates: readonly AutomationStatus[] = [
  AutomationStatus.IDLE,
  AutomationStatus.SCHEDULED,
  AutomationStatus.MONITORING
];

function isValidTaskConfig(config: unknown): boolean {
  return (
    config === null ||
    (typeof config === "object" && !Array.isArray(config))
  );
}

function sanitizeRun(run: AutomationRunDetails): AutomationRunDetails {
  const parsedResult = mockAutomationExecutionResultSchema.safeParse(
    run.result
  );
  return {
    ...run,
    result: parsedResult.success ? parsedResult.data : null,
    errorMessage:
      run.errorMessage === null
        ? null
        : sanitizeErrorMessage(run.errorMessage)
  };
}

export class AutomationRunService {
  constructor(
    private readonly taskRepository: AutomationTaskRepositoryPort =
      new AutomationTaskRepository(),
    private readonly repository: AutomationRunRepositoryPort =
      new AutomationRunRepository(),
    private readonly enqueuer: AutomationExecutionEnqueuer = defaultEnqueuer
  ) {}

  async create(taskId: string): Promise<AutomationRunDetails> {
    const task = await this.taskRepository.findById(taskId);
    if (!task) {
      throw ApiError.automationTaskNotFound();
    }
    if (!eligibleTaskStates.includes(task.status)) {
      throw ApiError.taskRunNotEligible();
    }
    if (!isValidTaskConfig(task.config)) {
      throw ApiError.invalidAutomationConfig();
    }

    const runId = randomUUID();
    const creation = await this.repository.createQueued(taskId, runId);
    if (creation.kind === "task_not_found") {
      throw ApiError.automationTaskNotFound();
    }
    if (creation.kind === "task_not_eligible") {
      throw ApiError.taskRunNotEligible();
    }
    if (creation.kind === "already_active") {
      throw ApiError.taskRunAlreadyActive();
    }
    if (creation.kind === "concurrent_conflict") {
      throw ApiError.conflict("Task run creation conflicted with another request");
    }

    const payload: AutomationExecutionJobPayload = { runId, taskId };
    try {
      const job = await this.enqueuer.enqueue(payload);
      const queueJobId = job.id ?? runId;
      if (queueJobId !== creation.run.queueJobId) {
        const persisted = await this.repository.setQueueJobId(
          runId,
          queueJobId
        );
        if (!persisted) {
          throw new Error("Could not persist automation queue job ID");
        }
      }
    } catch (error: unknown) {
      const rawMessage =
        error instanceof Error ? error.message : "Unknown queue error";
      console.error(
        `[automation-run] enqueue failed runId=${runId} error=${sanitizeErrorMessage(rawMessage)}`
      );
      return this.handleEnqueueFailure(runId);
    }

    const run = await this.repository.findById(runId);
    if (!run) {
      throw ApiError.automationRunNotFound();
    }
    return sanitizeRun(run);
  }

  async list(
    taskId: string,
    query: ListAutomationRunsQuery
  ): Promise<ListedAutomationRuns> {
    const task = await this.taskRepository.findById(taskId);
    if (!task) {
      throw ApiError.automationTaskNotFound();
    }
    const result = await this.repository.list(taskId, query);
    return {
      runs: result.runs.map(sanitizeRun),
      meta: buildPaginationMeta(query.page, query.limit, result.total)
    };
  }

  async get(runId: string): Promise<AutomationRunDetails> {
    const run = await this.repository.findById(runId);
    if (!run) {
      throw ApiError.automationRunNotFound();
    }
    return sanitizeRun(run);
  }

  private async handleEnqueueFailure(
    runId: string
  ): Promise<AutomationRunDetails> {
    try {
      const markedFailed = await this.repository.markQueueEnqueueFailed(runId);
      if (!markedFailed) {
        const current = await this.repository.findById(runId);
        if (current && current.status !== AutomationRunStatus.QUEUED) {
          return sanitizeRun(current);
        }
      }
    } catch (error: unknown) {
      const rawMessage =
        error instanceof Error ? error.message : "Unknown database error";
      console.error(
        `[automation-run] unable to record enqueue failure runId=${runId} error=${sanitizeErrorMessage(rawMessage)}`
      );
      throw ApiError.internal("Could not record automation queue failure");
    }
    throw ApiError.queueEnqueueFailed(runId);
  }
}
