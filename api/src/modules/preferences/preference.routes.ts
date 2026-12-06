import { Router } from "express";
import type { NotificationManagementPort } from "@concert/notifications";
import {
  updateNotificationPreferencesSchema
} from "@concert/notifications";
import { validateRequest } from "../../middleware/validate.js";
import { createPreferenceController } from "./preference.controller.js";

export function createPreferenceRouter(
  service: NotificationManagementPort
): Router {
  const router = Router();
  const controller = createPreferenceController(service);

  router.get("/", controller.get);
  router.patch(
    "/",
    validateRequest({ body: updateNotificationPreferencesSchema }),
    controller.update
  );

  return router;
}
