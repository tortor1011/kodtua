import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import type { AutomationTaskRepositoryPort } from "./automation-task.repository.js";
import {
  automationTaskIdParamsSchema,
  automationTaskTransitionSchema,
  createAutomationTaskSchema,
  listAutomationTasksQuerySchema,
  updateAutomationTaskSchema
} from "./automation-task.schema.js";
import { createAutomationTaskController } from "./automation-task.controller.js";
import { AutomationTaskService } from "./automation-task.service.js";
import type { LifecycleNotificationPort } from "@concert/notifications";

export function createAutomationTaskRouter(
  repository?: AutomationTaskRepositoryPort,
  notifications?: LifecycleNotificationPort
): Router {
  const router = Router();
  const controller = createAutomationTaskController(
    new AutomationTaskService(repository, notifications)
  );

  router.get(
    "/",
    validateRequest({ query: listAutomationTasksQuerySchema }),
    controller.list
  );
  router.post(
    "/",
    validateRequest({ body: createAutomationTaskSchema }),
    controller.create
  );
  router.get(
    "/:id",
    validateRequest({ params: automationTaskIdParamsSchema }),
    controller.get
  );
  router.patch(
    "/:id",
    validateRequest({
      params: automationTaskIdParamsSchema,
      body: updateAutomationTaskSchema
    }),
    controller.update
  );
  router.post(
    "/:id/transitions",
    validateRequest({
      params: automationTaskIdParamsSchema,
      body: automationTaskTransitionSchema
    }),
    controller.transition
  );
  router.delete(
    "/:id",
    validateRequest({ params: automationTaskIdParamsSchema }),
    controller.delete
  );

  return router;
}
