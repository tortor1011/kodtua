import { type Express } from "express";
import type { HealthRouterDeps } from "./routes/health.js";
import type { ConcertRepositoryPort } from "./modules/concerts/concert.repository.js";
import type { TicketCategoryRepositoryPort } from "./modules/ticket-categories/ticket-category.repository.js";
import type { AutomationTaskRepositoryPort } from "./modules/automation-tasks/automation-task.repository.js";
import type { AutomationRunRepositoryPort } from "./modules/automation-runs/automation-run.repository.js";
import type { AutomationExecutionEnqueuer } from "./modules/automation-runs/automation-run.service.js";
export interface CreateAppOptions {
    corsOrigin: string;
    healthDeps?: HealthRouterDeps;
    concertRepository?: ConcertRepositoryPort;
    ticketCategoryRepository?: TicketCategoryRepositoryPort;
    automationTaskRepository?: AutomationTaskRepositoryPort;
    automationRunRepository?: AutomationRunRepositoryPort;
    automationExecutionEnqueuer?: AutomationExecutionEnqueuer;
    disableRequestLogging?: boolean;
    registerExtraRoutes?: (app: Express) => void;
}
export declare function createApp(options: CreateAppOptions): Express;
