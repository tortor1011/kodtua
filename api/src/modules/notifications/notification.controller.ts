import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import type { ListNotificationsQuery } from "./notification.schema.js";
import { NotificationApiService } from "./notification.service.js";

export function createNotificationController(
  service: NotificationApiService
): {
  list: RequestHandler;
  get: RequestHandler;
  markRead: RequestHandler;
  markAllRead: RequestHandler;
  delete: RequestHandler;
} {
  return {
    list: async (_request, response) => {
      const { query } = getValidated<
        unknown,
        ListNotificationsQuery,
        unknown
      >(response);
      const result = await service.list(query);
      sendSuccess(response, {
        data: result.notifications,
        message: "Notifications retrieved successfully",
        meta: result.meta
      });
    },
    get: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(
        response
      );
      const notification = await service.get(params.id);
      sendSuccess(response, {
        data: notification,
        message: "Notification retrieved successfully"
      });
    },
    markRead: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(
        response
      );
      const notification = await service.markRead(params.id);
      sendSuccess(response, {
        data: notification,
        message: "Notification marked as read"
      });
    },
    markAllRead: async (_request, response) => {
      const updatedCount = await service.markAllRead();
      sendSuccess(response, {
        data: { updatedCount },
        message: "Unread notifications marked as read"
      });
    },
    delete: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(
        response
      );
      await service.delete(params.id);
      sendSuccess(response, {
        data: null,
        message: "Notification deleted successfully"
      });
    }
  };
}
