import type { Express } from "express";
import { type HealthRouterDeps } from "./health.js";
export interface RegisterRoutesOptions {
    healthDeps?: HealthRouterDeps;
    registerExtraRoutes?: (app: Express) => void;
}
export declare function registerRoutes(app: Express, options?: RegisterRoutesOptions): void;
