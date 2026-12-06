import { createHealthRouter } from "./health.js";
export function registerRoutes(app, options = {}) {
    app.use(createHealthRouter(options.healthDeps));
    if (options.registerExtraRoutes) {
        options.registerExtraRoutes(app);
    }
}
//# sourceMappingURL=index.js.map