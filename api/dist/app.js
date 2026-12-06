import cors from "cors";
import express from "express";
import helmet from "helmet";
import { globalErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { requestLoggerMiddleware } from "./middleware/request-logger.js";
import { registerRoutes } from "./routes/index.js";
export function createApp(options) {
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
//# sourceMappingURL=app.js.map