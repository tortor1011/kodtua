import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { QueueEvents, Worker, type Job } from "bullmq";
import {
  AutomationRunStatus,
  AutomationStatus,
  disconnectDatabase,
  getPrismaClient,
  NotificationType,
  Prisma
} from "@concert/database";
import {
  createBullMQConnection,
  closeQueues,
  disconnectRedis,
  getAutomationExecutionQueue
} from "@concert/queue";
import {
  AUTOMATION_EXECUTION_JOB_NAME,
  AUTOMATION_EXECUTION_QUEUE,
  type AutomationExecutionJobPayload,
  type AutomationExecutionJobResult
} from "@concert/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../../api/src/app.js";
import {
  AutomationExecutionProcessor,
  executeMockAutomation
} from "../automation-execution.processor.js";
import { AutomationRunWorkerRepository } from "../automation-run.repository.js";
import { AutomationRunRepository } from "../../../api/src/modules/automation-runs/automation-run.repository.js";
import { LOCAL_NOTIFICATION_PREFERENCES_KEY } from "@concert/notifications";

const integrationDatabaseUrl = process.env.INTEGRATION_DATABASE_URL;
const integrationRedisUrl = process.env.INTEGRATION_REDIS_URL;

if (!integrationDatabaseUrl || !integrationRedisUrl) {
  throw new Error(
    "Set INTEGRATION_DATABASE_URL and INTEGRATION_REDIS_URL to run backend integration tests"
  );
}

const databaseName = decodeURIComponent(
  new URL(integrationDatabaseUrl).pathname.replace(/^\/+/, "")
);
const redisDatabase = Number(new URL(integrationRedisUrl).pathname.slice(1));
if (!databaseName.endsWith("_test")) {
  throw new Error("INTEGRATION_DATABASE_URL must target a database ending in _test");
}
if (
  !Number.isInteger(redisDatabase) ||
  redisDatabase < 1 ||
  redisDatabase > 15
) {
  throw new Error("INTEGRATION_REDIS_URL must target an isolated Redis database (1-15)");
}

process.env.DATABASE_URL = integrationDatabaseUrl;
process.env.REDIS_URL = integrationRedisUrl;
process.env.NODE_ENV = "test";

const prisma = getPrismaClient();
const app = createApp({
  corsOrigin: "http://localhost:3000",
  disableRequestLogging: true
});
const queue = getAutomationExecutionQueue();
const queueEventsConnection = createBullMQConnection();
const queueEvents = new QueueEvents(AUTOMATION_EXECUTION_QUEUE, {
  connection: queueEventsConnection
});
const executionAttempts = new Map<string, number>();
const processor = new AutomationExecutionProcessor(undefined, async (task) => {
  const attempt = (executionAttempts.get(task.id) ?? 0) + 1;
  executionAttempts.set(task.id, attempt);
  if (task.name.startsWith("Retry Integration Task") && attempt === 1) {
    throw new Error("Transient integration execution failure");
  }
  if (task.name.startsWith("Failing Integration Task")) {
    throw new Error("Final integration execution failure");
  }
  return executeMockAutomation(task);
});
const workerConnection = createBullMQConnection();
let worker: Worker<
  AutomationExecutionJobPayload,
  AutomationExecutionJobResult
> | null = null;
let previousPreferences:
  | { id: string; value: Prisma.JsonValue }
  | null = null;
let preferencesSnapshotCaptured = false;
const testConcertIds: string[] = [];
const testCategoryIds: string[] = [];
const testTaskIds: string[] = [];
const testRunIds: string[] = [];
let apiServer: Server | null = null;
let apiBaseUrl = "";

interface ApiEnvelope {
  data: unknown;
}

async function requestApi(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<{ status: number; body: ApiEnvelope }> {
  const response = await fetch(new URL(path, apiBaseUrl), {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return {
    status: response.status,
    body: (await response.json()) as ApiEnvelope
  };
}

async function awaitJob(job: Job): Promise<unknown> {
  const completed = job.waitUntilFinished(queueEvents, 20_000);
  if (!worker) {
    worker = new Worker<
      AutomationExecutionJobPayload,
      AutomationExecutionJobResult
    >(
      AUTOMATION_EXECUTION_QUEUE,
      (queuedJob) =>
        processor.process({
          id: queuedJob.id,
          name: queuedJob.name,
          data: queuedJob.data,
          attemptsMade: queuedJob.attemptsMade,
          attempts: queuedJob.opts.attempts ?? 3
        }),
      {
        connection: workerConnection,
        concurrency: 2
      }
    );
    await worker.waitUntilReady();
  }
  return completed;
}

describe("PostgreSQL, Redis, API, and Worker integration", () => {
  beforeAll(async () => {
    await prisma.$connect();
    await queue.waitUntilReady();
    await queueEvents.waitUntilReady();
    apiServer = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      apiServer?.once("listening", resolve);
      apiServer?.once("error", reject);
    });
    const address = apiServer.address();
    if (!address || typeof address === "string") {
      throw new Error("Could not determine the integration API address");
    }
    apiBaseUrl = `http://127.0.0.1:${address.port}`;
    previousPreferences = await prisma.userPreference.findUnique({
      where: { key: LOCAL_NOTIFICATION_PREFERENCES_KEY },
      select: { id: true, value: true }
    });
    preferencesSnapshotCaptured = true;
    const health = await Promise.all([
      requestApi("GET", "/health"),
      requestApi("GET", "/health/database"),
      requestApi("GET", "/health/redis")
    ]);
    expect(health.map((response) => response.status)).toEqual([200, 200, 200]);
  });

  it("runs the persisted API-to-Worker lifecycle and enforces claim fencing", async () => {
    expect(
      (
        await requestApi("PATCH", "/api/preferences", {
          inAppEnabled: true,
          taskStartedEnabled: true,
          runSucceededEnabled: true,
          runFailedEnabled: true
        })
      ).status
    ).toBe(200);

    const concertResponse = await requestApi("POST", "/api/concerts", {
        name: `Integration Concert ${randomUUID()}`,
        artist: "Integration Artist",
        venue: "QA Venue",
        officialUrl: "https://example.test/tickets"
      });
    expect(concertResponse.status).toBe(201);
    const concertId = (concertResponse.body.data as { id: string }).id;
    testConcertIds.push(concertId);

    const categoryResponse = await requestApi(
      "POST",
      `/api/concerts/${concertId}/ticket-categories`,
      { name: "QA Category", price: "125.00", totalSeats: 10 }
    );
    expect(categoryResponse.status).toBe(201);
    const categoryId = (categoryResponse.body.data as { id: string }).id;
    testCategoryIds.push(categoryId);
    const cascadeConcert = await requestApi("POST", "/api/concerts", {
      name: `Cascade Concert ${randomUUID()}`,
      artist: "Integration Artist",
      venue: "QA Venue",
      officialUrl: "https://example.test/tickets"
    });
    expect(cascadeConcert.status).toBe(201);
    const cascadeConcertId = (cascadeConcert.body.data as { id: string }).id;
    testConcertIds.push(cascadeConcertId);
    const cascadeCategory = await requestApi(
      "POST",
      `/api/concerts/${cascadeConcertId}/ticket-categories`,
      { name: "Cascade Category", price: "10.00" }
    );
    expect(cascadeCategory.status).toBe(201);
    const cascadeCategoryId = (cascadeCategory.body.data as { id: string }).id;
    testCategoryIds.push(cascadeCategoryId);
    expect(
      (
        await requestApi("DELETE", `/api/concerts/${cascadeConcertId}`)
      ).status
    ).toBe(200);
    expect(
      await prisma.ticketCategory.findUnique({
        where: { id: cascadeCategoryId }
      })
    ).toBeNull();
    const duplicateCategory = await requestApi(
      "POST",
      `/api/concerts/${concertId}/ticket-categories`,
      { name: "QA Category", price: "125.00", totalSeats: 10 }
    );
    expect(duplicateCategory.status).toBe(409);
    await expect(
      prisma.automationTask.create({
        data: {
          concertId: randomUUID(),
          name: "Foreign-key regression probe"
        }
      })
    ).rejects.toMatchObject({ code: "P2003" });

    const runIndexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'AutomationRun'
    `;
    expect(runIndexes.map((index) => index.indexname)).toContain(
      "AutomationRun_taskId_status_idx"
    );
    expect(runIndexes.map((index) => index.indexname)).toContain(
      "AutomationRun_queueJobId_key"
    );

    const taskResponse = await requestApi("POST", "/api/automation-tasks", {
        concertId,
        ticketCategoryId: categoryId,
        name: `Integration Task ${randomUUID()}`,
        config: { mode: "mock" }
      });
    expect(taskResponse.status).toBe(201);
    const taskData = taskResponse.body.data as { id: string; status: string };
    const taskId = taskData.id;
    testTaskIds.push(taskId);
    expect(taskData.status).toBe(AutomationStatus.IDLE);

    expect(
      (
        await requestApi(
          "POST",
          `/api/automation-tasks/${taskId}/transitions`,
          { to: AutomationStatus.MONITORING }
        )
      ).status
    ).toBe(200);

    const runResponse = await requestApi(
      "POST",
      `/api/automation-tasks/${taskId}/runs`
    );
    expect(runResponse.status).toBe(201);
    const runId = (runResponse.body.data as { id: string }).id;
    testRunIds.push(runId);
    expect(runResponse.body.data).toMatchObject({
      taskId,
      queueJobId: runId,
      status: AutomationRunStatus.QUEUED
    });

    const queuedJob = await queue.getJob(runId);
    expect(queuedJob).toBeDefined();
    expect(queuedJob?.name).toBe(AUTOMATION_EXECUTION_JOB_NAME);
    expect(queuedJob?.data).toEqual({ runId, taskId });
    const completion = awaitJob(queuedJob!);
    await expect(completion).resolves.toMatchObject({ outcome: "SUCCEEDED" });

    const storedRun = await prisma.automationRun.findUniqueOrThrow({
      where: { id: runId }
    });
    expect(storedRun).toMatchObject({
      status: AutomationRunStatus.SUCCEEDED,
      result: { mode: "mock", outcome: "processed" }
    });
    expect(storedRun.startedAt).toBeInstanceOf(Date);
    expect(storedRun.finishedAt).toBeInstanceOf(Date);
    expect(
      await prisma.automationTask.findUniqueOrThrow({ where: { id: taskId } })
    ).toMatchObject({ status: AutomationStatus.MONITORING });

    const notification = await prisma.notification.findFirstOrThrow({
      where: {
        runId,
        type: NotificationType.RUN_SUCCEEDED
      }
    });
    const listedNotifications = await requestApi(
      "GET",
      "/api/notifications?type=RUN_SUCCEEDED&limit=100"
    );
    expect(listedNotifications.status).toBe(200);
    expect(
      (listedNotifications.body.data as Array<{ id: string }>).some(
        (item: { id: string }) => item.id === notification.id
      )
    ).toBe(true);
    expect(
      (
        await requestApi("GET", `/api/notifications/${notification.id}`)
      ).status
    ).toBe(200);
    expect(
      (
        await requestApi(
          "PATCH",
          `/api/notifications/${notification.id}/read`
        )
      ).status
    ).toBe(200);
    expect(
      await prisma.notification.findUniqueOrThrow({
        where: { id: notification.id }
      })
    ).toMatchObject({ isRead: true, readAt: expect.any(Date) });
    expect(
      (
        await requestApi("DELETE", `/api/ticket-categories/${categoryId}`)
      ).status
    ).toBe(200);
    expect(
      await prisma.automationTask.findUniqueOrThrow({ where: { id: taskId } })
    ).toMatchObject({ ticketCategoryId: null });
    expect((await requestApi("DELETE", `/api/automation-tasks/${taskId}`)).status)
      .toBe(409);
    expect((await requestApi("DELETE", `/api/concerts/${concertId}`)).status)
      .toBe(409);

    const duplicateResult = await processor.process({
      name: AUTOMATION_EXECUTION_JOB_NAME,
      data: { runId, taskId },
      attemptsMade: 0,
      attempts: 3
    });
    expect(duplicateResult.outcome).toBe("IGNORED");
    const duplicateRun = await prisma.automationRun.findUniqueOrThrow({
      where: { id: runId }
    });
    expect(duplicateRun.finishedAt).toEqual(storedRun.finishedAt);
    expect(duplicateRun.result).toEqual(storedRun.result);
    expect(
      await prisma.notification.count({
        where: { runId, type: NotificationType.RUN_SUCCEEDED }
      })
    ).toBe(1);

    expect(
      (
        await requestApi("PATCH", "/api/preferences", {
          runSucceededEnabled: false
        })
      ).status
    ).toBe(200);
    const secondTask = await requestApi("POST", "/api/automation-tasks", {
      concertId,
      name: `Suppressed Task ${randomUUID()}`
    });
    expect(secondTask.status).toBe(201);
    const secondTaskId = (secondTask.body.data as { id: string }).id;
    testTaskIds.push(secondTaskId);
    expect(
      (
        await requestApi(
          "POST",
          `/api/automation-tasks/${secondTaskId}/transitions`,
          { to: AutomationStatus.MONITORING }
        )
      ).status
    ).toBe(200);
    const secondRunResponse = await requestApi(
      "POST",
      `/api/automation-tasks/${secondTaskId}/runs`
    );
    expect(secondRunResponse.status).toBe(201);
    const secondRunId = (secondRunResponse.body.data as { id: string }).id;
    testRunIds.push(secondRunId);
    const secondJob = await queue.getJob(secondRunId);
    expect(secondJob).toBeDefined();
    await expect(awaitJob(secondJob!)).resolves.toMatchObject({
      outcome: "SUCCEEDED"
    });
    expect(
      await prisma.notification.count({
        where: { runId: secondRunId, type: NotificationType.RUN_SUCCEEDED }
      })
    ).toBe(0);
    expect(
      await prisma.notification.findUniqueOrThrow({
        where: { id: notification.id }
      })
    ).toMatchObject({ isRead: true });

    const retryTask = await requestApi("POST", "/api/automation-tasks", {
      concertId,
      name: `Retry Integration Task ${randomUUID()}`
    });
    expect(retryTask.status).toBe(201);
    const retryTaskId = (retryTask.body.data as { id: string }).id;
    testTaskIds.push(retryTaskId);
    expect(
      (
        await requestApi(
          "POST",
          `/api/automation-tasks/${retryTaskId}/transitions`,
          { to: AutomationStatus.MONITORING }
        )
      ).status
    ).toBe(200);
    const retryRunResponse = await requestApi(
      "POST",
      `/api/automation-tasks/${retryTaskId}/runs`
    );
    expect(retryRunResponse.status).toBe(201);
    const retryRunId = (retryRunResponse.body.data as { id: string }).id;
    testRunIds.push(retryRunId);
    const retryJob = await queue.getJob(retryRunId);
    expect(retryJob).toBeDefined();
    await expect(awaitJob(retryJob!)).resolves.toMatchObject({
      outcome: "SUCCEEDED"
    });
    expect(executionAttempts.get(retryTaskId)).toBe(2);
    expect(
      await prisma.notification.count({
        where: { runId: retryRunId, type: NotificationType.RUN_FAILED }
      })
    ).toBe(0);

    const failingTask = await requestApi("POST", "/api/automation-tasks", {
      concertId,
      name: `Failing Integration Task ${randomUUID()}`
    });
    expect(failingTask.status).toBe(201);
    const failingTaskId = (failingTask.body.data as { id: string }).id;
    testTaskIds.push(failingTaskId);
    expect(
      (
        await requestApi(
          "POST",
          `/api/automation-tasks/${failingTaskId}/transitions`,
          { to: AutomationStatus.MONITORING }
        )
      ).status
    ).toBe(200);
    const failingRunResponse = await requestApi(
      "POST",
      `/api/automation-tasks/${failingTaskId}/runs`
    );
    expect(failingRunResponse.status).toBe(201);
    const failingRunId = (failingRunResponse.body.data as { id: string }).id;
    testRunIds.push(failingRunId);
    const failingJob = await queue.getJob(failingRunId);
    expect(failingJob).toBeDefined();
    await expect(awaitJob(failingJob!)).rejects.toThrow();
    expect(executionAttempts.get(failingTaskId)).toBe(3);
    expect(
      await prisma.automationRun.findUniqueOrThrow({
        where: { id: failingRunId }
      })
    ).toMatchObject({
      status: AutomationRunStatus.FAILED,
      errorCode: "EXECUTION_FAILED"
    });
    expect(
      await prisma.notification.count({
        where: { runId: failingRunId, type: NotificationType.RUN_FAILED }
      })
    ).toBe(1);

    const concurrentCreates = await Promise.all([
      new AutomationRunRepository(prisma).createQueued(taskId, randomUUID()),
      new AutomationRunRepository(prisma).createQueued(taskId, randomUUID())
    ]);
    expect(
      concurrentCreates.filter((result) => result.kind === "created")
    ).toHaveLength(1);
    expect(
      concurrentCreates.some(
        (result) =>
          result.kind === "already_active" ||
          result.kind === "concurrent_conflict"
      )
    ).toBe(true);
    const concurrentRun = concurrentCreates.find(
      (result) => result.kind === "created"
    );
    if (concurrentRun?.kind === "created") {
      testRunIds.push(concurrentRun.run.id);
    }

    const fencedRun = await prisma.automationRun.create({
      data: { taskId, status: AutomationRunStatus.QUEUED }
    });
    testRunIds.push(fencedRun.id);
    const workerRepository = new AutomationRunWorkerRepository(prisma);
    const firstClaim = await workerRepository.claimRun(
      fencedRun.id,
      taskId,
      new Date(Date.now() - 60_000),
      new Date()
    );
    expect(firstClaim).not.toBeNull();
    const reclaimedClaim = await workerRepository.claimRun(
      fencedRun.id,
      taskId,
      new Date(Date.now() + 60_000),
      new Date(Date.now() + 60_001)
    );
    expect(reclaimedClaim).toBe((firstClaim ?? 0) + 1);
    if (firstClaim === null || reclaimedClaim === null) {
      throw new Error("Expected the run to be claimed twice");
    }
    const result = { mode: "mock" as const, outcome: "processed" as const };
    expect(
      await workerRepository.markRunSucceeded(
        fencedRun.id,
        taskId,
        firstClaim,
        result,
        new Date()
      )
    ).toBe(false);
    expect(
      await workerRepository.markRunSucceeded(
        fencedRun.id,
        taskId,
        reclaimedClaim,
        result,
        new Date()
      )
    ).toBe(true);
  });

  afterAll(async () => {
    if (worker) {
      await worker.close();
    }
    if (apiServer) {
      await new Promise<void>((resolve, reject) => {
        apiServer?.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await queueEvents.close();
    for (const connection of [workerConnection, queueEventsConnection]) {
      if (connection.status !== "end") {
        try {
          await connection.quit();
        } catch {
          connection.disconnect();
        }
      }
    }

    await prisma.notification.deleteMany({
      where: {
        OR: [
          { taskId: { in: testTaskIds } },
          { runId: { in: testRunIds } }
        ]
      }
    });
    await prisma.automationRun.deleteMany({
      where: { id: { in: testRunIds } }
    });
    await prisma.automationTask.deleteMany({
      where: { id: { in: testTaskIds } }
    });
    await prisma.ticketCategory.deleteMany({
      where: { id: { in: testCategoryIds } }
    });
    await prisma.concert.deleteMany({
      where: { id: { in: testConcertIds } }
    });

    if (preferencesSnapshotCaptured) {
      if (previousPreferences) {
        await prisma.userPreference.update({
          where: { id: previousPreferences.id },
          data: {
            value: previousPreferences.value as Prisma.InputJsonValue
          }
        });
      } else {
        await prisma.userPreference.deleteMany({
          where: { key: LOCAL_NOTIFICATION_PREFERENCES_KEY }
        });
      }
    }

    for (const runId of testRunIds) {
      const job = await queue.getJob(runId);
      if (job) {
        await job.remove();
      }
    }
    await closeQueues();
    await disconnectRedis();
    await disconnectDatabase();
  });
});
