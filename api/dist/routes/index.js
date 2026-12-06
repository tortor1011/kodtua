import { createHealthRouter } from "./health.js";
import { createConcertRouter } from "../modules/concerts/concert.routes.js";
import { createTicketCategoryRouter } from "../modules/ticket-categories/ticket-category.routes.js";
export function registerRoutes(app, options = {}) {
    app.use(createHealthRouter(options.healthDeps));
    app.use("/api/concerts", createConcertRouter(options.concertRepository));
    app.use("/api", createTicketCategoryRouter(options.ticketCategoryRepository));
    if (options.registerExtraRoutes) {
        options.registerExtraRoutes(app);
    }
}
//# sourceMappingURL=index.js.map