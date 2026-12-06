import { ConcertStatus } from "@concert/database";
import { z } from "zod";

const concertFields = {
  name: z.string().trim().min(1, "name cannot be empty").max(200),
  artist: z.string().trim().min(1, "artist cannot be empty").max(200),
  venue: z.string().trim().min(1, "venue cannot be empty").max(250),
  description: z.string().trim().max(5000).nullable().optional(),
  imageUrl: z.string().trim().url().max(2048).nullable().optional(),
  officialUrl: z.string().trim().url().max(2048),
  saleStartsAt: z
    .string()
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .nullable()
    .optional(),
  eventDate: z
    .string()
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .nullable()
    .optional(),
  status: z.nativeEnum(ConcertStatus).optional()
};

export const createConcertSchema = z.object(concertFields).strict();

export const updateConcertSchema = z
  .object(concertFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided"
  });

export const concertIdParamsSchema = z.object({
  id: z.string().uuid()
});

export const concertSortBySchema = z.enum([
  "createdAt",
  "updatedAt",
  "name",
  "artist",
  "saleStartsAt",
  "eventDate"
]);

export const listConcertsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(200).optional(),
    status: z.nativeEnum(ConcertStatus).optional(),
    sortBy: concertSortBySchema.default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc")
  })
  .strict();

export type CreateConcertInput = z.infer<typeof createConcertSchema>;
export type UpdateConcertInput = z.infer<typeof updateConcertSchema>;
export type ListConcertsQuery = z.infer<typeof listConcertsQuerySchema>;
