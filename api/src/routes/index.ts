import type { Express } from "express";
import { createHealthRouter, type HealthRouterDeps } from "./health.js";
import {
  createConcertRouter
} from "../modules/concerts/concert.routes.js";
import type { ConcertRepositoryPort } from "../modules/concerts/concert.repository.js";
import { createTicketCategoryRouter } from "../modules/ticket-categories/ticket-category.routes.js";
import type { TicketCategoryRepositoryPort } from "../modules/ticket-categories/ticket-category.repository.js";
import { createAutomationTaskRouter } from "../modules/automation-tasks/automation-task.routes.js";
import type { AutomationTaskRepositoryPort } from "../modules/automation-tasks/automation-task.repository.js";
import { createAutomationRunRouter } from "../modules/automation-runs/automation-run.routes.js";
import type { AutomationRunRepositoryPort } from "../modules/automation-runs/automation-run.repository.js";
import type { AutomationExecutionEnqueuer } from "../modules/automation-runs/automation-run.service.js";
import {
  NotificationService,
  type LifecycleNotificationPort,
  type NotificationServicePort
} from "@concert/notifications";
import { createNotificationRouter } from "../modules/notifications/notification.routes.js";
import { createPreferenceRouter } from "../modules/preferences/preference.routes.js";

export interface RegisterRoutesOptions {
  healthDeps?: HealthRouterDeps;
  concertRepository?: ConcertRepositoryPort;
  ticketCategoryRepository?: TicketCategoryRepositoryPort;
  automationTaskRepository?: AutomationTaskRepositoryPort;
  automationRunRepository?: AutomationRunRepositoryPort;
  automationExecutionEnqueuer?: AutomationExecutionEnqueuer;
  notificationService?: NotificationServicePort;
  lifecycleNotifications?: LifecycleNotificationPort;
  registerExtraRoutes?: (app: Express) => void;
}

export function registerRoutes(
  app: Express,
  options: RegisterRoutesOptions = {}
): void {
  const notificationService =
    options.notificationService ?? new NotificationService();
  const lifecycleNotifications =
    options.lifecycleNotifications ?? notificationService;
  app.use(createHealthRouter(options.healthDeps));
  app.use("/api/concerts", createConcertRouter(options.concertRepository));
  app.use("/api", createTicketCategoryRouter(options.ticketCategoryRepository));
  app.use(
    "/api/automation-tasks",
    createAutomationTaskRouter(
      options.automationTaskRepository,
      lifecycleNotifications
    )
  );
  app.use(
    "/api",
    createAutomationRunRouter({
      taskRepository: options.automationTaskRepository,
      runRepository: options.automationRunRepository,
      enqueuer: options.automationExecutionEnqueuer
    })
  );
  app.use("/api/notifications", createNotificationRouter(notificationService));
  app.use("/api/preferences", createPreferenceRouter(notificationService));

  if (options.registerExtraRoutes) {
    options.registerExtraRoutes(app);
  }
}
