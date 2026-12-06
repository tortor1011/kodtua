import { Router } from "express";
import type { NotificationManagementPort } from "@concert/notifications";
import { validateRequest } from "../../middleware/validate.js";
import { createNotificationController } from "./notification.controller.js";
import {
  listNotificationsQuerySchema,
  notificationIdParamsSchema
} from "./notification.schema.js";
import { NotificationApiService } from "./notification.service.js";

export function createNotificationRouter(
  service: NotificationManagementPort
): Router {
  const router = Router();
  const controller = createNotificationController(
    new NotificationApiService(service)
  );

  router.get("/", validateRequest({ query: listNotificationsQuerySchema }), controller.list);
  router.patch("/read-all", controller.markAllRead);
  router.get(
    "/:id",
    validateRequest({ params: notificationIdParamsSchema }),
    controller.get
  );
  router.patch(
    "/:id/read",
    validateRequest({ params: notificationIdParamsSchema }),
    controller.markRead
  );
  router.delete(
    "/:id",
    validateRequest({ params: notificationIdParamsSchema }),
    controller.delete
  );

  return router;
}
