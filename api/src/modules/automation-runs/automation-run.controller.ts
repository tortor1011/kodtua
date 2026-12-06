import type { RequestHandler } from "express";
import { sendCreated, sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import type { ListAutomationRunsQuery } from "./automation-run.schema.js";
import { AutomationRunService } from "./automation-run.service.js";

export function createAutomationRunController(
  service: AutomationRunService = new AutomationRunService()
): {
  create: RequestHandler;
  list: RequestHandler;
  get: RequestHandler;
} {
  return {
    create: async (_request, response) => {
      const { params } = getValidated<
        unknown,
        unknown,
        { taskId: string }
      >(response);
      const run = await service.create(params.taskId);
      sendCreated(response, {
        data: run,
        message: "Automation run queued successfully"
      });
    },
    list: async (_request, response) => {
      const { params, query } = getValidated<
        unknown,
        ListAutomationRunsQuery,
        { taskId: string }
      >(response);
      const result = await service.list(params.taskId, query);
      sendSuccess(response, {
        data: result.runs,
        message: "Automation runs retrieved successfully",
        meta: result.meta
      });
    },
    get: async (_request, response) => {
      const { params } = getValidated<
        unknown,
        unknown,
        { runId: string }
      >(response);
      const run = await service.get(params.runId);
      sendSuccess(response, {
        data: run,
        message: "Automation run retrieved successfully"
      });
    }
  };
}
