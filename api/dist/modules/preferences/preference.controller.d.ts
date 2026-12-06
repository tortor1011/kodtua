import type { RequestHandler } from "express";
import type { NotificationManagementPort } from "@concert/notifications";
export declare function createPreferenceController(service: NotificationManagementPort): {
    get: RequestHandler;
    update: RequestHandler;
};
