import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import {
  globalErrorHandler,
  notFoundHandler
} from "./middleware/error-handler.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { requestLoggerMiddleware } from "./middleware/request-logger.js";
import { registerRoutes } from "./routes/index.js";
import type { HealthRouterDeps } from "./routes/health.js";
import type { ConcertRepositoryPort } from "./modules/concerts/concert.repository.js";
import type { TicketCategoryRepositoryPort } from "./modules/ticket-categories/ticket-category.repository.js";
import type { AutomationTaskRepositoryPort } from "./modules/automation-tasks/automation-task.repository.js";
import type { AutomationRunRepositoryPort } from "./modules/automation-runs/automation-run.repository.js";
import type { AutomationExecutionEnqueuer } from "./modules/automation-runs/automation-run.service.js";
import type {
  LifecycleNotificationPort,
  NotificationServicePort
} from "@concert/notifications";

export interface CreateAppOptions {
  corsOrigin: string;
  healthDeps?: HealthRouterDeps;
  concertRepository?: ConcertRepositoryPort;
  ticketCategoryRepository?: TicketCategoryRepositoryPort;
  automationTaskRepository?: AutomationTaskRepositoryPort;
  automationRunRepository?: AutomationRunRepositoryPort;
  automationExecutionEnqueuer?: AutomationExecutionEnqueuer;
  notificationService?: NotificationServicePort;
  lifecycleNotifications?: LifecycleNotificationPort;
  disableRequestLogging?: boolean;
  registerExtraRoutes?: (app: Express) => void;
}

export function createApp(options: CreateAppOptions): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: options.corsOrigin }));
  app.use(requestIdMiddleware);

  if (!options.disableRequestLogging) {
    app.use(requestLoggerMiddleware);
  }

  app.use(express.json({ limit: "1mb" }));

  registerRoutes(app, {
    healthDeps: options.healthDeps,
    concertRepository: options.concertRepository,
    ticketCategoryRepository: options.ticketCategoryRepository,
    automationTaskRepository: options.automationTaskRepository,
    automationRunRepository: options.automationRunRepository,
    automationExecutionEnqueuer: options.automationExecutionEnqueuer,
    notificationService: options.notificationService,
    lifecycleNotifications: options.lifecycleNotifications,
    registerExtraRoutes: options.registerExtraRoutes
  });

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
