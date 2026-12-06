import {
  AutomationRunStatus,
  AutomationStatus,
  Prisma
} from "@concert/database";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import type {
  AutomationTaskDetails,
  AutomationTaskListResult,
  AutomationTaskRepositoryPort,
  DeleteAutomationTaskResult
} from "../automation-tasks/automation-task.repository.js";
import type {
  CreateAutomationTaskInput,
  ListAutomationTasksQuery,
  UpdateAutomationTaskInput
} from "../automation-tasks/automation-task.schema.js";
import type {
  AutomationRunDetails,
  AutomationRunListResult,
  AutomationRunRepositoryPort,
  CreateQueuedRunResult
} from "./automation-run.repository.js";
import type {
  ListAutomationRunsQuery
} from "./automation-run.schema.js";
import type {
  AutomationExecutionEnqueuer
} from "./automation-run.service.js";

const taskId = "550e8400-e29b-41d4-a716-446655440000";
const secondTaskId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";
const missingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function task(
  id: string,
  status: AutomationStatus = AutomationStatus.IDLE,
  config: Prisma.JsonValue | null = null
): AutomationTaskDetails {
  const timestamp = new Date("2026-01-01T00:00:00.000Z");
  return {
    id,
    concertId: "7ba7b810-9dad-41d1-80b4-00c04fd430c8",
    ticketCategoryId: null,
    name: "Automation task",
    status,
    scheduledAt: null,
    config,
    lastRunAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    concert: {
      id: "7ba7b810-9dad-41d1-80b4-00c04fd430c8",
      name: "Concert",
      artist: "Example Artist",
      venue: "Bangkok Arena",
      eventDate: null,
      saleStartsAt: null,
      status: "UPCOMING"
    },
    ticketCategory: null
  };
}

class InMemoryAutomationTaskRepository
  implements AutomationTaskRepositoryPort
{
  readonly tasks = new Map<string, AutomationTaskDetails>([
    [taskId, task(taskId)],
    [secondTaskId, task(secondTaskId, AutomationStatus.MONITORING)]
  ]);

  async concertExists(): Promise<boolean> {
    return true;
  }

  async ticketCategoryBelongsToConcert(): Promise<boolean> {
    return false;
  }

  async list(
    _query: ListAutomationTasksQuery
  ): Promise<AutomationTaskListResult> {
    return { tasks: [], total: 0 };
  }

  async findById(id: string): Promise<AutomationTaskDetails | null> {
    return this.tasks.get(id) ?? null;
  }

  async create(
    _data: CreateAutomationTaskInput,
    _scheduledAt: Date | null,
    _status: AutomationStatus
  ): Promise<AutomationTaskDetails> {
    throw new Error("Not used by Automation Run API tests");
  }

  async update(
    _id: string,
    _expectedStatus: AutomationStatus,
    _data: UpdateAutomationTaskInput,
    _scheduledAt: Date | null | undefined,
    _status: AutomationStatus
  ): Promise<boolean> {
    return false;
  }

  async transition(): Promise<boolean> {
    return false;
  }

  async delete(): Promise<DeleteAutomationTaskResult> {
    return "not_found";
  }
}

class InMemoryAutomationRunRepository
  implements AutomationRunRepositoryPort
{
  readonly runs = new Map<string, AutomationRunDetails>();
  failQueueJobIdPersistence = false;

  constructor(private readonly taskRepository: InMemoryAutomationTaskRepository) {}

  async createQueued(
    parentTaskId: string,
    runId: string
  ): Promise<CreateQueuedRunResult> {
    const parentTask = this.taskRepository.tasks.get(parentTaskId);
    if (!parentTask) {
      return { kind: "task_not_found" };
    }
    if (
      ![
        AutomationStatus.IDLE,
        AutomationStatus.SCHEDULED,
        AutomationStatus.MONITORING
      ].includes(parentTask.status)
    ) {
      return { kind: "task_not_eligible" };
    }
    if (
      [...this.runs.values()].some(
        (run) =>
          run.taskId === parentTaskId &&
          (run.status === AutomationRunStatus.QUEUED ||
            run.status === AutomationRunStatus.PROCESSING)
      )
    ) {
      return { kind: "already_active" };
    }
    const now = new Date();
    const created: AutomationRunDetails = {
      id: runId,
      taskId: parentTaskId,
      queueJobId: null,
      status: AutomationRunStatus.QUEUED,
      startedAt: null,
      finishedAt: null,
      errorCode: null,
      errorMessage: null,
      result: null,
      createdAt: now,
      updatedAt: now,
      task: { id: parentTaskId }
    };
    this.runs.set(runId, created);
    return { kind: "created", run: created };
  }

  async setQueueJobId(runId: string, queueJobId: string): Promise<boolean> {
    if (this.failQueueJobIdPersistence) {
      return false;
    }
    const run = this.runs.get(runId);
    if (!run) {
      return false;
    }
    run.queueJobId = queueJobId;
    return true;
  }

  async markQueueEnqueueFailed(runId: string): Promise<boolean> {
    const run = this.runs.get(runId);
    if (!run || run.status !== AutomationRunStatus.QUEUED) {
      return false;
    }
    run.status = AutomationRunStatus.FAILED;
    run.finishedAt = new Date();
    run.errorCode = "QUEUE_ENQUEUE_FAILED";
    run.errorMessage = "Automation run could not be queued";
    return true;
  }

  async list(
    parentTaskId: string,
    query: ListAutomationRunsQuery
  ): Promise<AutomationRunListResult> {
    let matches = [...this.runs.values()].filter(
      (run) => run.taskId === parentTaskId
    );
    if (query.status) {
      matches = matches.filter((run) => run.status === query.status);
    }
    matches.sort((left, right) => {
      const leftValue = left[query.sortBy];
      const rightValue = right[query.sortBy];
      const comparison =
        leftValue instanceof Date && rightValue instanceof Date
          ? leftValue.getTime() - rightValue.getTime()
          : String(leftValue ?? "").localeCompare(String(rightValue ?? ""));
      return query.sortOrder === "asc" ? comparison : -comparison;
    });
    const offset = (query.page - 1) * query.limit;
    return {
      runs: matches.slice(offset, offset + query.limit),
      total: matches.length
    };
  }

  async findById(runId: string): Promise<AutomationRunDetails | null> {
    return this.runs.get(runId) ?? null;
  }

  seedRun(
    id: string,
    parentTaskId: string,
    status: AutomationRunStatus,
    createdAt: Date
  ): AutomationRunDetails {
    const run: AutomationRunDetails = {
      id,
      taskId: parentTaskId,
      queueJobId: `queue-${id}`,
      status,
      startedAt: status === AutomationRunStatus.QUEUED ? null : createdAt,
      finishedAt:
        status === AutomationRunStatus.SUCCEEDED ? createdAt : null,
      errorCode: null,
      errorMessage: null,
      result:
        status === AutomationRunStatus.SUCCEEDED
          ? { mode: "mock", outcome: "processed" }
          : null,
      createdAt,
      updatedAt: createdAt,
      task: { id: parentTaskId }
    };
    this.runs.set(id, run);
    return run;
  }
}

class FakeAutomationEnqueuer implements AutomationExecutionEnqueuer {
  payloads: Array<{ runId: string; taskId: string }> = [];
  error: Error | null = null;
  returnedId: string | undefined;

  async enqueue(payload: { runId: string; taskId: string }) {
    this.payloads.push(payload);
    if (this.error) {
      throw this.error;
    }
    return { id: this.returnedId ?? payload.runId };
  }
}

describe("Automation Run API integration", () => {
  let taskRepository: InMemoryAutomationTaskRepository;
  let runRepository: InMemoryAutomationRunRepository;
  let enqueuer: FakeAutomationEnqueuer;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    taskRepository = new InMemoryAutomationTaskRepository();
    runRepository = new InMemoryAutomationRunRepository(taskRepository);
    enqueuer = new FakeAutomationEnqueuer();
    app = createApp({
      corsOrigin: "http://localhost:3000",
      disableRequestLogging: true,
      automationTaskRepository: taskRepository,
      automationRunRepository: runRepository,
      automationExecutionEnqueuer: enqueuer
    });
  });

  it("creates a queued run and enqueues only runId and taskId", async () => {
    const response = await request(app).post(
      `/api/automation-tasks/${taskId}/runs`
    );

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      taskId,
      queueJobId: response.body.data.id,
      status: "QUEUED",
      startedAt: null
    });
    expect(enqueuer.payloads).toEqual([
      { runId: response.body.data.id, taskId }
    ]);
  });

  it("rejects nonexistent and terminal tasks", async () => {
    const missing = await request(app).post(
      `/api/automation-tasks/${missingId}/runs`
    );
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("AUTOMATION_TASK_NOT_FOUND");

    taskRepository.tasks.set(
      taskId,
      task(taskId, AutomationStatus.COMPLETED)
    );
    const terminal = await request(app).post(
      `/api/automation-tasks/${taskId}/runs`
    );
    expect(terminal.status).toBe(409);
    expect(terminal.body.error.code).toBe("TASK_RUN_NOT_ELIGIBLE");
    expect(enqueuer.payloads).toHaveLength(0);
  });

  it("rejects a non-object task configuration before creating a run", async () => {
    taskRepository.tasks.set(taskId, task(taskId, AutomationStatus.IDLE, "invalid"));
    const response = await request(app).post(
      `/api/automation-tasks/${taskId}/runs`
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_AUTOMATION_CONFIG");
    expect(runRepository.runs.size).toBe(0);
    expect(enqueuer.payloads).toHaveLength(0);
  });

  it("prevents concurrent duplicate runs for one task", async () => {
    const responses = await Promise.all([
      request(app).post(`/api/automation-tasks/${taskId}/runs`),
      request(app).post(`/api/automation-tasks/${taskId}/runs`)
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409
    ]);
    expect(
      [...runRepository.runs.values()].filter(
        (run) => run.status === AutomationRunStatus.QUEUED
      )
    ).toHaveLength(1);
    expect(enqueuer.payloads).toHaveLength(1);
  });

  it("marks a run failed when Redis enqueue fails", async () => {
    enqueuer.error = new Error(
      "redis://user:private@cache:6379 connection refused"
    );
    const response = await request(app).post(
      `/api/automation-tasks/${taskId}/runs`
    );

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("QUEUE_ENQUEUE_FAILED");
    const failedRun = [...runRepository.runs.values()][0];
    expect(failedRun).toMatchObject({
      status: AutomationRunStatus.FAILED,
      queueJobId: null,
      errorCode: "QUEUE_ENQUEUE_FAILED",
      errorMessage: "Automation run could not be queued"
    });
    expect(failedRun?.finishedAt).toBeInstanceOf(Date);
  });

  it("marks the run failed if the returned queue job ID cannot be persisted", async () => {
    enqueuer.returnedId = "unexpected-job-id";
    runRepository.failQueueJobIdPersistence = true;
    const response = await request(app).post(
      `/api/automation-tasks/${taskId}/runs`
    );

    expect(response.status).toBe(503);
    expect([...runRepository.runs.values()][0]?.status).toBe(
      AutomationRunStatus.FAILED
    );
  });

  it("lists runs with pagination, status filtering, and allowlisted sorting", async () => {
    const firstAt = new Date("2026-01-01T00:00:00.000Z");
    const secondAt = new Date("2026-01-02T00:00:00.000Z");
    runRepository.seedRun(
      "7ba7b810-9dad-41d1-80b4-00c04fd430c8",
      taskId,
      AutomationRunStatus.SUCCEEDED,
      firstAt
    );
    runRepository.seedRun(
      "7ba7b811-9dad-41d1-80b4-00c04fd430c8",
      taskId,
      AutomationRunStatus.SUCCEEDED,
      secondAt
    );
    runRepository.seedRun(
      "7ba7b812-9dad-41d1-80b4-00c04fd430c8",
      taskId,
      AutomationRunStatus.FAILED,
      secondAt
    );

    const response = await request(app).get(
      `/api/automation-tasks/${taskId}/runs?status=SUCCEEDED&page=1&limit=1&sortBy=createdAt&sortOrder=asc`
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].createdAt).toBe(firstAt.toISOString());
    expect(response.body.meta).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2
    });

    const invalidSort = await request(app).get(
      `/api/automation-tasks/${taskId}/runs?sortBy=taskId`
    );
    expect(invalidSort.status).toBe(400);

    const missingTask = await request(app).get(
      `/api/automation-tasks/${missingId}/runs`
    );
    expect(missingTask.status).toBe(404);
  });

  it("returns run details with a sanitized error and only the safe mock result", async () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    const run = runRepository.seedRun(
      "7ba7b810-9dad-41d1-80b4-00c04fd430c8",
      taskId,
      AutomationRunStatus.FAILED,
      createdAt
    );
    run.queueJobId = "automation-job-1";
    run.errorCode = "EXECUTION_FAILED";
    run.errorMessage = "redis://user:private@cache:6379 failed";
    run.result = {
      authorization: "do-not-return",
      details: { stack: "internal stack" }
    };

    const response = await request(app).get(
      `/api/automation-runs/${run.id}`
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: run.id,
      taskId,
      queueJobId: "automation-job-1",
      errorCode: "EXECUTION_FAILED",
      task: { id: taskId }
    });
    expect(response.body.data.errorMessage).not.toContain("private");
    expect(response.body.data.result).toBeNull();
    expect(response.body.data).not.toHaveProperty("stack");
  });
});
