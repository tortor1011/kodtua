import type { Express } from "express";
import { type HealthRouterDeps } from "./health.js";
import type { ConcertRepositoryPort } from "../modules/concerts/concert.repository.js";
import type { TicketCategoryRepositoryPort } from "../modules/ticket-categories/ticket-category.repository.js";
export interface RegisterRoutesOptions {
    healthDeps?: HealthRouterDeps;
    concertRepository?: ConcertRepositoryPort;
    ticketCategoryRepository?: TicketCategoryRepositoryPort;
    registerExtraRoutes?: (app: Express) => void;
}
export declare function registerRoutes(app: Express, options?: RegisterRoutesOptions): void;
