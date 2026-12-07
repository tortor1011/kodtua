import {
  notificationListDataSchema,
  notificationResponseSchema,
  type NotificationListQuery
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function listNotifications(query: NotificationListQuery = {}) {
  return apiClient.get("/api/notifications", {
    query,
    dataSchema: notificationListDataSchema
  });
}

export function getNotification(id: string) {
  return apiClient.get(`/api/notifications/${encodeURIComponent(id)}`, {
    dataSchema: notificationResponseSchema
  });
}
