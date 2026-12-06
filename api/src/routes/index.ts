import type { Express } from "express";
import { createHealthRouter, type HealthRouterDeps } from "./health.js";

export interface RegisterRoutesOptions {
  healthDeps?: HealthRouterDeps;
  registerExtraRoutes?: (app: Express) => void;
}

export function registerRoutes(
  app: Express,
  options: RegisterRoutesOptions = {}
): void {
  app.use(createHealthRouter(options.healthDeps));

  if (options.registerExtraRoutes) {
    options.registerExtraRoutes(app);
  }
}
