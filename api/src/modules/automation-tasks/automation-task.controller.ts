import type { RequestHandler } from "express";
import { sendCreated, sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import type {
  AutomationTaskTransitionInput,
  CreateAutomationTaskInput,
  ListAutomationTasksQuery,
  UpdateAutomationTaskInput
} from "./automation-task.schema.js";
import { AutomationTaskService } from "./automation-task.service.js";

export function createAutomationTaskController(
  service: AutomationTaskService = new AutomationTaskService()
): {
  list: RequestHandler;
  create: RequestHandler;
  get: RequestHandler;
  update: RequestHandler;
  transition: RequestHandler;
  delete: RequestHandler;
} {
  return {
    list: async (_request, response) => {
      const { query } = getValidated<
        unknown,
        ListAutomationTasksQuery,
        unknown
      >(response);
      const result = await service.list(query);
      sendSuccess(response, {
        data: result.tasks,
        message: "Automation tasks retrieved successfully",
        meta: result.meta
      });
    },
    create: async (_request, response) => {
      const { body } = getValidated<
        CreateAutomationTaskInput,
        unknown,
        unknown
      >(response);
      const task = await service.create(body);
      sendCreated(response, {
        data: task,
        message: "Automation task created successfully"
      });
    },
    get: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(
        response
      );
      const task = await service.get(params.id);
      sendSuccess(response, {
        data: task,
        message: "Automation task retrieved successfully"
      });
    },
    update: async (_request, response) => {
      const { body, params } = getValidated<
        UpdateAutomationTaskInput,
        unknown,
        { id: string }
      >(response);
      const task = await service.update(params.id, body);
      sendSuccess(response, {
        data: task,
        message: "Automation task updated successfully"
      });
    },
    transition: async (_request, response) => {
      const { body, params } = getValidated<
        AutomationTaskTransitionInput,
        unknown,
        { id: string }
      >(response);
      const task = await service.transition(params.id, body.to);
      sendSuccess(response, {
        data: task,
        message: "Automation task state updated successfully"
      });
    },
    delete: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(
        response
      );
      await service.delete(params.id);
      sendSuccess(response, {
        data: null,
        message: "Automation task deleted successfully"
      });
    }
  };
}
