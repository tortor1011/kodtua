import {
  type Notification
} from "@concert/database";
import type {
  NotificationListQuery,
  NotificationManagementPort,
  NotificationPreferences,
  UpdateNotificationPreferences
} from "@concert/notifications";
import { ApiError } from "../../lib/errors.js";
import { buildPaginationMeta } from "../../lib/response.js";
import type { PaginationMeta } from "../../types/api.js";
import type { ListNotificationsQuery } from "./notification.schema.js";

export interface ListedNotifications {
  notifications: Notification[];
  meta: PaginationMeta;
}

export class NotificationApiService {
  constructor(
    private readonly service: NotificationManagementPort
  ) {}

  async list(query: ListNotificationsQuery): Promise<ListedNotifications> {
    const result = await this.service.list({
      page: query.page,
      limit: query.limit,
      ...(query.isRead !== undefined ? { isRead: query.isRead } : {}),
      ...(query.type !== undefined ? { type: query.type } : {}),
      sortOrder: query.sortOrder
    } satisfies NotificationListQuery);
    return {
      notifications: result.notifications,
      meta: buildPaginationMeta(query.page, query.limit, result.total)
    };
  }

  async get(id: string): Promise<Notification> {
    const notification = await this.service.get(id);
    if (!notification) {
      throw ApiError.notificationNotFound();
    }
    return notification;
  }

  async markRead(id: string): Promise<Notification> {
    const notification = await this.service.markRead(id);
    if (!notification) {
      throw ApiError.notificationNotFound();
    }
    return notification;
  }

  markAllRead(): Promise<number> {
    return this.service.markAllRead();
  }

  async delete(id: string): Promise<void> {
    if (!(await this.service.delete(id))) {
      throw ApiError.notificationNotFound();
    }
  }

  getPreferences(): Promise<NotificationPreferences> {
    return this.service.getPreferences();
  }

  updatePreferences(
    patch: UpdateNotificationPreferences
  ): Promise<NotificationPreferences> {
    return this.service.updatePreferences(patch);
  }
}
