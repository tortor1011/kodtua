import { createHealthRouter } from "./health.js";
import { createConcertRouter } from "../modules/concerts/concert.routes.js";
import { createTicketCategoryRouter } from "../modules/ticket-categories/ticket-category.routes.js";
import { createAutomationTaskRouter } from "../modules/automation-tasks/automation-task.routes.js";
import { createAutomationRunRouter } from "../modules/automation-runs/automation-run.routes.js";
import { NotificationService } from "@concert/notifications";
import { createNotificationRouter } from "../modules/notifications/notification.routes.js";
import { createPreferenceRouter } from "../modules/preferences/preference.routes.js";
export function registerRoutes(app, options = {}) {
    const notificationService = options.notificationService ?? new NotificationService();
    const lifecycleNotifications = options.lifecycleNotifications ?? notificationService;
    app.use(createHealthRouter(options.healthDeps));
    app.use("/api/concerts", createConcertRouter(options.concertRepository));
    app.use("/api", createTicketCategoryRouter(options.ticketCategoryRepository));
    app.use("/api/automation-tasks", createAutomationTaskRouter(options.automationTaskRepository, lifecycleNotifications));
    app.use("/api", createAutomationRunRouter({
        taskRepository: options.automationTaskRepository,
        runRepository: options.automationRunRepository,
        enqueuer: options.automationExecutionEnqueuer
    }));
    app.use("/api/notifications", createNotificationRouter(notificationService));
    app.use("/api/preferences", createPreferenceRouter(notificationService));
    if (options.registerExtraRoutes) {
        options.registerExtraRoutes(app);
    }
}
//# sourceMappingURL=index.js.map