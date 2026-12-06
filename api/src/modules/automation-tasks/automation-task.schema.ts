import { AutomationStatus } from "@concert/database";
import { z } from "zod";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema)
  ])
);

const configSchema = z.record(z.string(), jsonValueSchema);
const scheduledAtSchema = z.string().datetime({ offset: true });

export const automationTaskIdParamsSchema = z.object({
  id: z.string().uuid()
});

export const createAutomationTaskSchema = z
  .object({
    concertId: z.string().uuid(),
    ticketCategoryId: z.string().uuid().optional(),
    name: z.string().trim().min(1, "name cannot be empty").max(200),
    scheduledAt: scheduledAtSchema.optional(),
    config: configSchema.optional()
  })
  .strict();

export const updateAutomationTaskSchema = z
  .object({
    name: z.string().trim().min(1, "name cannot be empty").max(200).optional(),
    scheduledAt: scheduledAtSchema.nullable().optional(),
    config: configSchema.optional(),
    ticketCategoryId: z.string().uuid().nullable().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided"
  });

export const automationTaskTransitionSchema = z
  .object({
    to: z.nativeEnum(AutomationStatus)
  })
  .strict();

export const automationTaskSortBySchema = z.enum([
  "createdAt",
  "updatedAt",
  "scheduledAt",
  "name"
]);

export const listAutomationTasksQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    concertId: z.string().uuid().optional(),
    status: z.nativeEnum(AutomationStatus).optional(),
    search: z.string().trim().min(1).optional(),
    sortBy: automationTaskSortBySchema.default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc")
  })
  .strict();

export type CreateAutomationTaskInput = z.infer<
  typeof createAutomationTaskSchema
>;
export type UpdateAutomationTaskInput = z.infer<
  typeof updateAutomationTaskSchema
>;
export type AutomationTaskTransitionInput = z.infer<
  typeof automationTaskTransitionSchema
>;
export type ListAutomationTasksQuery = z.infer<
  typeof listAutomationTasksQuerySchema
>;
export type AutomationTaskConfig = z.infer<typeof configSchema>;
