import {
  concertMonitorJobNameSchema,
  HEALTH_CHECK_JOB_NAME,
  healthCheckJobPayloadSchema,
  healthCheckJobResultSchema,
  type HealthCheckJobResult
} from "@concert/shared";

export interface MonitorJobInput {
  id?: string;
  name: string;
  data: unknown;
}

export async function processConcertMonitorJob(
  job: MonitorJobInput
): Promise<HealthCheckJobResult> {
  const jobId = job.id ?? "unknown";
  const parsedName = concertMonitorJobNameSchema.safeParse(job.name);

  if (!parsedName.success) {
    throw new Error(`Unsupported job name "${job.name}" for job ${jobId}`);
  }

  switch (parsedName.data) {
    case HEALTH_CHECK_JOB_NAME: {
      const payload = healthCheckJobPayloadSchema.parse(job.data);
      const result = healthCheckJobResultSchema.parse({
        ok: true,
        jobName: HEALTH_CHECK_JOB_NAME,
        requestedBy: payload.requestedBy,
        processedAt: new Date().toISOString(),
        ...(payload.note !== undefined ? { note: payload.note } : {})
      });

      console.log(
        `[worker] executed job id=${jobId} name=${parsedName.data} requestedBy=${payload.requestedBy} ok=${result.ok}`
      );
      return result;
    }
  }
}
