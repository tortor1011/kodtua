import { z } from "zod";
export declare const notificationIdParamsSchema: z.ZodObject<{
    id: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
}, {
    id: string;
}>;
export declare const notificationSortBySchema: z.ZodLiteral<"createdAt">;
export declare const listNotificationsQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
    isRead: z.ZodOptional<z.ZodEffects<z.ZodEnum<["true", "false"]>, boolean, "true" | "false">>;
    type: z.ZodOptional<z.ZodNativeEnum<{
        INFO: "INFO";
        SUCCESS: "SUCCESS";
        WARNING: "WARNING";
        ERROR: "ERROR";
        TASK_SCHEDULED: "TASK_SCHEDULED";
        TASK_STARTED: "TASK_STARTED";
        EVENT_AVAILABLE: "EVENT_AVAILABLE";
        USER_ACTION_REQUIRED: "USER_ACTION_REQUIRED";
        RUN_SUCCEEDED: "RUN_SUCCEEDED";
        RUN_FAILED: "RUN_FAILED";
        TASK_CANCELLED: "TASK_CANCELLED";
    }>>;
    sortBy: z.ZodDefault<z.ZodLiteral<"createdAt">>;
    sortOrder: z.ZodDefault<z.ZodEnum<["asc", "desc"]>>;
}, "strict", z.ZodTypeAny, {
    page: number;
    limit: number;
    sortOrder: "asc" | "desc";
    sortBy: "createdAt";
    type?: "EVENT_AVAILABLE" | "INFO" | "SUCCESS" | "WARNING" | "ERROR" | "TASK_SCHEDULED" | "TASK_STARTED" | "USER_ACTION_REQUIRED" | "RUN_SUCCEEDED" | "RUN_FAILED" | "TASK_CANCELLED" | undefined;
    isRead?: boolean | undefined;
}, {
    type?: "EVENT_AVAILABLE" | "INFO" | "SUCCESS" | "WARNING" | "ERROR" | "TASK_SCHEDULED" | "TASK_STARTED" | "USER_ACTION_REQUIRED" | "RUN_SUCCEEDED" | "RUN_FAILED" | "TASK_CANCELLED" | undefined;
    isRead?: "true" | "false" | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    sortOrder?: "asc" | "desc" | undefined;
    sortBy?: "createdAt" | undefined;
}>;
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
