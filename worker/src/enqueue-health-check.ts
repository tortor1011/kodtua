import { getEnv } from "@concert/config";
import { closeConcertMonitorQueue, enqueueHealthCheckJob } from "@concert/queue";

async function main(): Promise<void> {
  getEnv();
  const job = await enqueueHealthCheckJob({
    requestedBy: "cli-script",
    requestedAt: new Date().toISOString(),
    note: "Manual Sprint 2 health-check job"
  });

  console.log(`[worker:enqueue] enqueued job id=${job.id ?? "unknown"} name=${job.name}`);
  await closeConcertMonitorQueue();
}

main().catch((error: unknown) => {
  console.error("[worker:enqueue] failed to enqueue health-check job", error);
  process.exitCode = 1;
});
