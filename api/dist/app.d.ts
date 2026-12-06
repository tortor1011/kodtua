import { type Express } from "express";
import type { HealthRouterDeps } from "./routes/health.js";
export interface CreateAppOptions {
    corsOrigin: string;
    healthDeps?: HealthRouterDeps;
    disableRequestLogging?: boolean;
    registerExtraRoutes?: (app: Express) => void;
}
export declare function createApp(options: CreateAppOptions): Express;
