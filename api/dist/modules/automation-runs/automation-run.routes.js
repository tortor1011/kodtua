import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import { automationRunIdParamsSchema, automationRunTaskIdParamsSchema, listAutomationRunsQuerySchema } from "./automation-run.schema.js";
import { createAutomationRunController } from "./automation-run.controller.js";
import { AutomationRunService } from "./automation-run.service.js";
export function createAutomationRunRouter(options = {}) {
    const router = Router();
    const controller = createAutomationRunController(new AutomationRunService(options.taskRepository, options.runRepository, options.enqueuer));
    router.post("/automation-tasks/:taskId/runs", validateRequest({ params: automationRunTaskIdParamsSchema }), controller.create);
    router.get("/automation-tasks/:taskId/runs", validateRequest({
        params: automationRunTaskIdParamsSchema,
        query: listAutomationRunsQuerySchema
    }), controller.list);
    router.get("/automation-runs/:runId", validateRequest({ params: automationRunIdParamsSchema }), controller.get);
    return router;
}
//# sourceMappingURL=automation-run.routes.js.map