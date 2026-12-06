import { type Notification } from "@concert/database";
import type { NotificationManagementPort, NotificationPreferences, UpdateNotificationPreferences } from "@concert/notifications";
import type { PaginationMeta } from "../../types/api.js";
import type { ListNotificationsQuery } from "./notification.schema.js";
export interface ListedNotifications {
    notifications: Notification[];
    meta: PaginationMeta;
}
export declare class NotificationApiService {
    private readonly service;
    constructor(service: NotificationManagementPort);
    list(query: ListNotificationsQuery): Promise<ListedNotifications>;
    get(id: string): Promise<Notification>;
    markRead(id: string): Promise<Notification>;
    markAllRead(): Promise<number>;
    delete(id: string): Promise<void>;
    getPreferences(): Promise<NotificationPreferences>;
    updatePreferences(patch: UpdateNotificationPreferences): Promise<NotificationPreferences>;
}
