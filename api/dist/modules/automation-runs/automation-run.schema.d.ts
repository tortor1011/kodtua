import { z } from "zod";
export declare const automationRunTaskIdParamsSchema: z.ZodObject<{
    taskId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    taskId: string;
}, {
    taskId: string;
}>;
export declare const automationRunIdParamsSchema: z.ZodObject<{
    runId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    runId: string;
}, {
    runId: string;
}>;
export declare const listAutomationRunsQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        QUEUED: "QUEUED";
        PROCESSING: "PROCESSING";
        SUCCEEDED: "SUCCEEDED";
        FAILED: "FAILED";
        CANCELLED: "CANCELLED";
    }>>;
    sortBy: z.ZodDefault<z.ZodEnum<["createdAt", "startedAt", "finishedAt"]>>;
    sortOrder: z.ZodDefault<z.ZodEnum<["asc", "desc"]>>;
}, "strict", z.ZodTypeAny, {
    limit: number;
    page: number;
    sortBy: "createdAt" | "startedAt" | "finishedAt";
    sortOrder: "asc" | "desc";
    status?: "CANCELLED" | "FAILED" | "QUEUED" | "PROCESSING" | "SUCCEEDED" | undefined;
}, {
    status?: "CANCELLED" | "FAILED" | "QUEUED" | "PROCESSING" | "SUCCEEDED" | undefined;
    limit?: number | undefined;
    page?: number | undefined;
    sortBy?: "createdAt" | "startedAt" | "finishedAt" | undefined;
    sortOrder?: "asc" | "desc" | undefined;
}>;
export type ListAutomationRunsQuery = z.infer<typeof listAutomationRunsQuerySchema>;
