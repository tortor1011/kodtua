import { type HealthCheckJobResult } from "@concert/shared";
export interface MonitorJobInput {
    id?: string;
    name: string;
    data: unknown;
}
export declare function processConcertMonitorJob(job: MonitorJobInput): Promise<HealthCheckJobResult>;
