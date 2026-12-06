import { createHealthRouter } from "./health.js";
import { createConcertRouter } from "../modules/concerts/concert.routes.js";
import { createTicketCategoryRouter } from "../modules/ticket-categories/ticket-category.routes.js";
import { createAutomationTaskRouter } from "../modules/automation-tasks/automation-task.routes.js";
import { createAutomationRunRouter } from "../modules/automation-runs/automation-run.routes.js";
export function registerRoutes(app, options = {}) {
    app.use(createHealthRouter(options.healthDeps));
    app.use("/api/concerts", createConcertRouter(options.concertRepository));
    app.use("/api", createTicketCategoryRouter(options.ticketCategoryRepository));
    app.use("/api/automation-tasks", createAutomationTaskRouter(options.automationTaskRepository));
    app.use("/api", createAutomationRunRouter({
        taskRepository: options.automationTaskRepository,
        runRepository: options.automationRunRepository,
        enqueuer: options.automationExecutionEnqueuer
    }));
    if (options.registerExtraRoutes) {
        options.registerExtraRoutes(app);
    }
}
//# sourceMappingURL=index.js.map