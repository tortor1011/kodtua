import { NotificationType } from "@concert/database";
import { z } from "zod";

export const notificationIdParamsSchema = z.object({
  id: z.string().uuid()
});

export const notificationSortBySchema = z.literal("createdAt");

export const listNotificationsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    isRead: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    type: z.nativeEnum(NotificationType).optional(),
    sortBy: notificationSortBySchema.default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc")
  })
  .strict();

export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;
