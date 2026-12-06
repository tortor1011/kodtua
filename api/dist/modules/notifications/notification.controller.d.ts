import type { RequestHandler } from "express";
import { NotificationApiService } from "./notification.service.js";
export declare function createNotificationController(service: NotificationApiService): {
    list: RequestHandler;
    get: RequestHandler;
    markRead: RequestHandler;
    markAllRead: RequestHandler;
    delete: RequestHandler;
};
