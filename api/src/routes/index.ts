import type { Express } from "express";
import { createHealthRouter, type HealthRouterDeps } from "./health.js";
import {
  createConcertRouter
} from "../modules/concerts/concert.routes.js";
import type { ConcertRepositoryPort } from "../modules/concerts/concert.repository.js";
import { createTicketCategoryRouter } from "../modules/ticket-categories/ticket-category.routes.js";
import type { TicketCategoryRepositoryPort } from "../modules/ticket-categories/ticket-category.repository.js";

export interface RegisterRoutesOptions {
  healthDeps?: HealthRouterDeps;
  concertRepository?: ConcertRepositoryPort;
  ticketCategoryRepository?: TicketCategoryRepositoryPort;
  registerExtraRoutes?: (app: Express) => void;
}

export function registerRoutes(
  app: Express,
  options: RegisterRoutesOptions = {}
): void {
  app.use(createHealthRouter(options.healthDeps));
  app.use("/api/concerts", createConcertRouter(options.concertRepository));
  app.use("/api", createTicketCategoryRouter(options.ticketCategoryRepository));

  if (options.registerExtraRoutes) {
    options.registerExtraRoutes(app);
  }
}
