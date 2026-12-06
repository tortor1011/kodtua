import { AutomationRunStatus } from "@concert/database";
import { z } from "zod";

export const automationRunTaskIdParamsSchema = z.object({
  taskId: z.string().uuid()
});

export const automationRunIdParamsSchema = z.object({
  runId: z.string().uuid()
});

export const listAutomationRunsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z.nativeEnum(AutomationRunStatus).optional(),
    sortBy: z.enum(["createdAt", "startedAt", "finishedAt"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc")
  })
  .strict();

export type ListAutomationRunsQuery = z.infer<
  typeof listAutomationRunsQuerySchema
>;
