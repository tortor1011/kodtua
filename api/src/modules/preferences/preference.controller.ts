import type { RequestHandler } from "express";
import type { NotificationManagementPort } from "@concert/notifications";
import { sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import type { UpdateNotificationPreferences } from "@concert/notifications";

export function createPreferenceController(
  service: NotificationManagementPort
): {
  get: RequestHandler;
  update: RequestHandler;
} {
  return {
    get: async (_request, response) => {
      const preferences = await service.getPreferences();
      sendSuccess(response, {
        data: preferences,
        message: "Notification preferences retrieved successfully"
      });
    },
    update: async (_request, response) => {
      const { body } = getValidated<
        UpdateNotificationPreferences,
        unknown,
        unknown
      >(response);
      const preferences = await service.updatePreferences(body);
      sendSuccess(response, {
        data: preferences,
        message: "Notification preferences updated successfully"
      });
    }
  };
}
