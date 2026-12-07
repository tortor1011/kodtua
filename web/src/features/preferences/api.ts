import {
  notificationPreferencesSchema,
  updateNotificationPreferencesSchema,
  type UpdateNotificationPreferences
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function getNotificationPreferences() {
  return apiClient.get("/api/preferences", {
    dataSchema: notificationPreferencesSchema
  });
}

export function updateNotificationPreferences(
  preferences: UpdateNotificationPreferences
) {
  const body = updateNotificationPreferencesSchema.parse(preferences);
  return apiClient.patch("/api/preferences", body, {
    dataSchema: notificationPreferencesSchema
  });
}
