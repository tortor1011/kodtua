import { Worker, type Job } from "bullmq";
import { getEnv } from "@concert/config";
import { disconnectDatabase } from "@concert/database";
import {
  closeQueues,
  createBullMQConnection,
  sanitizeRedisError
} from "@concert/queue";
import {
  AUTOMATION_EXECUTION_QUEUE,
  CONCERT_MONITOR_QUEUE,
  automationExecutionJobPayloadSchema,
  type AutomationExecutionJobPayload,
  type AutomationExecutionJobResult,
  type HealthCheckJobResult
} from "@concert/shared";
import {
  AutomationExecutionProcessor,
  sanitizeWorkerError
} from "./automation-execution.processor.js";
import { processConcertMonitorJob } from "./processor.js";

const env = getEnv();
const workerConnection = createBullMQConnection();
const automationWorkerConnection = createBullMQConnection();
const automationProcessor = new AutomationExecutionProcessor();

const worker = new Worker<unknown, HealthCheckJobResult>(
  CONCERT_MONITOR_QUEUE,
  async (job: Job) => processConcertMonitorJob({ id: job.id, name: job.name, data: job.data }),
  {
    connection: workerConnection,
    concurrency: 5
  }
);

const automationWorker = new Worker<
  AutomationExecutionJobPayload,
  AutomationExecutionJobResult
>(
  AUTOMATION_EXECUTION_QUEUE,
  async (job: Job<AutomationExecutionJobPayload>) =>
    automationProcessor.process({
      id: job.id,
      name: job.name,
      data: job.data,
      attemptsMade: job.attemptsMade,
      attempts: job.opts.attempts ?? 3
    }),
  {
    connection: automationWorkerConnection,
    concurrency: 3,
    lockDuration: 30_000,
    maxStalledCount: 1
  }
);

worker.on("ready", () => {
  console.log(
    `[worker] ready on queue=${CONCERT_MONITOR_QUEUE} (${env.NODE_ENV}); no external booking actions are enabled`
  );
});

worker.on("completed", (job, result) => {
  console.log(
    `[worker] completed job id=${job.id ?? "unknown"} name=${job.name} result=${JSON.stringify(result)}`
  );
});

worker.on("failed", (job, error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    `[worker] failed job id=${job?.id ?? "unknown"} name=${job?.name ?? "unknown"} error=${sanitizeRedisError(message)}`
  );
});

worker.on("error", (error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[worker] worker error: ${sanitizeRedisError(message)}`);
});

automationWorker.on("ready", () => {
  console.log(
    `[worker] ready on queue=${AUTOMATION_EXECUTION_QUEUE} (${env.NODE_ENV}); execution handler is mock-only`
  );
});

automationWorker.on("completed", (job, result) => {
  console.log(
    `[worker] completed job id=${job.id ?? "unknown"} name=${job.name} outcome=${result.outcome}`
  );
});

automationWorker.on("failed", (job, error) => {
  const message = sanitizeWorkerError(error);
  console.error(
    `[worker] failed job id=${job?.id ?? "unknown"} name=${job?.name ?? "unknown"} error=${message}`
  );
  if (!job || job.attemptsMade < (job.opts.attempts ?? 3)) {
    return;
  }
  const payload = automationExecutionJobPayloadSchema.safeParse(job.data);
  if (!payload.success) {
    console.error("[worker] final failure had an invalid automation job payload");
    return;
  }
  void automationProcessor
    .recordFinalFailure(payload.data, error)
    .catch((recordError: unknown) => {
      console.error(
        `[worker] unable to record final automation failure: ${sanitizeWorkerError(recordError)}`
      );
    });
});

automationWorker.on("error", (error) => {
  console.error(`[worker] automation worker error: ${sanitizeWorkerError(error)}`);
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log(`[worker] received ${signal}, shutting down gracefully`);

  const workerCloseResults = await Promise.allSettled([
    worker.close(),
    automationWorker.close()
  ]);
  for (const result of workerCloseResults) {
    if (result.status === "rejected") {
      console.error(
        `[worker] error closing worker: ${sanitizeWorkerError(result.reason)}`
      );
    }
  }
  const cleanupResults = await Promise.allSettled([
    closeQueues(),
    closeWorkerConnection(workerConnection),
    closeWorkerConnection(automationWorkerConnection),
    disconnectDatabase()
  ]);
  for (const result of cleanupResults) {
    if (result.status === "rejected") {
      console.error(
        `[worker] shutdown cleanup failed: ${sanitizeWorkerError(result.reason)}`
      );
    }
  }
  console.log("[worker] shutdown complete");
  process.exit(0);
}

async function closeWorkerConnection(
  connection: ReturnType<typeof createBullMQConnection>
): Promise<void> {
  if (connection.status === "end") {
    return;
  }
  try {
    await connection.quit();
  } catch {
    connection.disconnect();
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
