import { sendCreated, sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import { AutomationRunService } from "./automation-run.service.js";
export function createAutomationRunController(service = new AutomationRunService()) {
    return {
        create: async (_request, response) => {
            const { params } = getValidated(response);
            const run = await service.create(params.taskId);
            sendCreated(response, {
                data: run,
                message: "Automation run queued successfully"
            });
        },
        list: async (_request, response) => {
            const { params, query } = getValidated(response);
            const result = await service.list(params.taskId, query);
            sendSuccess(response, {
                data: result.runs,
                message: "Automation runs retrieved successfully",
                meta: result.meta
            });
        },
        get: async (_request, response) => {
            const { params } = getValidated(response);
            const run = await service.get(params.runId);
            sendSuccess(response, {
                data: run,
                message: "Automation run retrieved successfully"
            });
        }
    };
}
//# sourceMappingURL=automation-run.controller.js.map