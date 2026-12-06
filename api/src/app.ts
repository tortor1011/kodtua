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

export interface CreateAppOptions {
  corsOrigin: string;
  healthDeps?: HealthRouterDeps;
  concertRepository?: ConcertRepositoryPort;
  ticketCategoryRepository?: TicketCategoryRepositoryPort;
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
    registerExtraRoutes: options.registerExtraRoutes
  });

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
