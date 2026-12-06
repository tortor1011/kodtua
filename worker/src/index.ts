import { Worker, type Job } from "bullmq";
import { getEnv } from "@concert/config";
import { closeConcertMonitorQueue, createBullMQConnection, sanitizeRedisError } from "@concert/queue";
import { CONCERT_MONITOR_QUEUE, type HealthCheckJobResult } from "@concert/shared";
import { processConcertMonitorJob } from "./processor.js";

const env = getEnv();
const workerConnection = createBullMQConnection();

const worker = new Worker<unknown, HealthCheckJobResult>(
  CONCERT_MONITOR_QUEUE,
  async (job: Job) => processConcertMonitorJob({ id: job.id, name: job.name, data: job.data }),
  {
    connection: workerConnection,
    concurrency: 5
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

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log(`[worker] received ${signal}, shutting down gracefully`);

  await worker.close();
  await closeConcertMonitorQueue();

  if (workerConnection.status !== "end") {
    try {
      await workerConnection.quit();
    } catch {
      workerConnection.disconnect();
    }
  }

  console.log("[worker] shutdown complete");
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
