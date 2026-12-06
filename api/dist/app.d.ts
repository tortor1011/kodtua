import { type Express } from "express";
import type { HealthRouterDeps } from "./routes/health.js";
import type { ConcertRepositoryPort } from "./modules/concerts/concert.repository.js";
import type { TicketCategoryRepositoryPort } from "./modules/ticket-categories/ticket-category.repository.js";
export interface CreateAppOptions {
    corsOrigin: string;
    healthDeps?: HealthRouterDeps;
    concertRepository?: ConcertRepositoryPort;
    ticketCategoryRepository?: TicketCategoryRepositoryPort;
    disableRequestLogging?: boolean;
    registerExtraRoutes?: (app: Express) => void;
}
export declare function createApp(options: CreateAppOptions): Express;
