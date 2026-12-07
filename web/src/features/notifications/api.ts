import {
  notificationListDataSchema,
  notificationResponseSchema,
  type NotificationListQuery
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function listNotifications(
  query: NotificationListQuery = {},
  signal?: AbortSignal
) {
  return apiClient.get("/api/notifications", {
    query,
    signal,
    dataSchema: notificationListDataSchema
  });
}

export function getNotification(id: string) {
  return apiClient.get(`/api/notifications/${encodeURIComponent(id)}`, {
    dataSchema: notificationResponseSchema
  });
}
