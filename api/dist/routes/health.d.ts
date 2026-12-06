import { Router } from "express";
import { type DatabaseHealthResult } from "@concert/database";
import { type RedisHealthResult } from "@concert/queue";
export interface HealthRouterDeps {
    checkDatabase?: () => Promise<DatabaseHealthResult>;
    checkRedis?: () => Promise<RedisHealthResult>;
}
export declare function createHealthRouter(deps?: HealthRouterDeps): Router;
