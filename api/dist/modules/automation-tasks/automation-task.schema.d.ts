import { z } from "zod";
type JsonValue = string | number | boolean | null | JsonValue[] | {
    [key: string]: JsonValue;
};
declare const configSchema: z.ZodRecord<z.ZodString, z.ZodType<JsonValue, z.ZodTypeDef, JsonValue>>;
export declare const automationTaskIdParamsSchema: z.ZodObject<{
    id: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
}, {
    id: string;
}>;
export declare const createAutomationTaskSchema: z.ZodObject<{
    concertId: z.ZodString;
    ticketCategoryId: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    scheduledAt: z.ZodOptional<z.ZodString>;
    config: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, z.ZodTypeDef, JsonValue>>>;
}, "strict", z.ZodTypeAny, {
    name: string;
    concertId: string;
    ticketCategoryId?: string | undefined;
    scheduledAt?: string | undefined;
    config?: Record<string, JsonValue> | undefined;
}, {
    name: string;
    concertId: string;
    ticketCategoryId?: string | undefined;
    scheduledAt?: string | undefined;
    config?: Record<string, JsonValue> | undefined;
}>;
export declare const updateAutomationTaskSchema: z.ZodEffects<z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    scheduledAt: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    config: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, z.ZodTypeDef, JsonValue>>>;
    ticketCategoryId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strict", z.ZodTypeAny, {
    name?: string | undefined;
    ticketCategoryId?: string | null | undefined;
    scheduledAt?: string | null | undefined;
    config?: Record<string, JsonValue> | undefined;
}, {
    name?: string | undefined;
    ticketCategoryId?: string | null | undefined;
    scheduledAt?: string | null | undefined;
    config?: Record<string, JsonValue> | undefined;
}>, {
    name?: string | undefined;
    ticketCategoryId?: string | null | undefined;
    scheduledAt?: string | null | undefined;
    config?: Record<string, JsonValue> | undefined;
}, {
    name?: string | undefined;
    ticketCategoryId?: string | null | undefined;
    scheduledAt?: string | null | undefined;
    config?: Record<string, JsonValue> | undefined;
}>;
export declare const automationTaskTransitionSchema: z.ZodObject<{
    to: z.ZodNativeEnum<{
        IDLE: "IDLE";
        SCHEDULED: "SCHEDULED";
        MONITORING: "MONITORING";
        PAUSED: "PAUSED";
        EVENT_AVAILABLE: "EVENT_AVAILABLE";
        AWAITING_USER: "AWAITING_USER";
        BOOKING_ASSISTANCE: "BOOKING_ASSISTANCE";
        AWAITING_CONFIRMATION: "AWAITING_CONFIRMATION";
        COMPLETED: "COMPLETED";
        CANCELLED: "CANCELLED";
        FAILED: "FAILED";
    }>;
}, "strict", z.ZodTypeAny, {
    to: "CANCELLED" | "COMPLETED" | "IDLE" | "SCHEDULED" | "MONITORING" | "PAUSED" | "EVENT_AVAILABLE" | "AWAITING_USER" | "BOOKING_ASSISTANCE" | "AWAITING_CONFIRMATION" | "FAILED";
}, {
    to: "CANCELLED" | "COMPLETED" | "IDLE" | "SCHEDULED" | "MONITORING" | "PAUSED" | "EVENT_AVAILABLE" | "AWAITING_USER" | "BOOKING_ASSISTANCE" | "AWAITING_CONFIRMATION" | "FAILED";
}>;
export declare const automationTaskSortBySchema: z.ZodEnum<["createdAt", "updatedAt", "scheduledAt", "name"]>;
export declare const listAutomationTasksQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
    concertId: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        IDLE: "IDLE";
        SCHEDULED: "SCHEDULED";
        MONITORING: "MONITORING";
        PAUSED: "PAUSED";
        EVENT_AVAILABLE: "EVENT_AVAILABLE";
        AWAITING_USER: "AWAITING_USER";
        BOOKING_ASSISTANCE: "BOOKING_ASSISTANCE";
        AWAITING_CONFIRMATION: "AWAITING_CONFIRMATION";
        COMPLETED: "COMPLETED";
        CANCELLED: "CANCELLED";
        FAILED: "FAILED";
    }>>;
    search: z.ZodOptional<z.ZodString>;
    sortBy: z.ZodDefault<z.ZodEnum<["createdAt", "updatedAt", "scheduledAt", "name"]>>;
    sortOrder: z.ZodDefault<z.ZodEnum<["asc", "desc"]>>;
}, "strict", z.ZodTypeAny, {
    limit: number;
    page: number;
    sortBy: "name" | "createdAt" | "updatedAt" | "scheduledAt";
    sortOrder: "asc" | "desc";
    status?: "CANCELLED" | "COMPLETED" | "IDLE" | "SCHEDULED" | "MONITORING" | "PAUSED" | "EVENT_AVAILABLE" | "AWAITING_USER" | "BOOKING_ASSISTANCE" | "AWAITING_CONFIRMATION" | "FAILED" | undefined;
    search?: string | undefined;
    concertId?: string | undefined;
}, {
    status?: "CANCELLED" | "COMPLETED" | "IDLE" | "SCHEDULED" | "MONITORING" | "PAUSED" | "EVENT_AVAILABLE" | "AWAITING_USER" | "BOOKING_ASSISTANCE" | "AWAITING_CONFIRMATION" | "FAILED" | undefined;
    search?: string | undefined;
    concertId?: string | undefined;
    limit?: number | undefined;
    page?: number | undefined;
    sortBy?: "name" | "createdAt" | "updatedAt" | "scheduledAt" | undefined;
    sortOrder?: "asc" | "desc" | undefined;
}>;
export type CreateAutomationTaskInput = z.infer<typeof createAutomationTaskSchema>;
export type UpdateAutomationTaskInput = z.infer<typeof updateAutomationTaskSchema>;
export type AutomationTaskTransitionInput = z.infer<typeof automationTaskTransitionSchema>;
export type ListAutomationTasksQuery = z.infer<typeof listAutomationTasksQuerySchema>;
export type AutomationTaskConfig = z.infer<typeof configSchema>;
export {};
