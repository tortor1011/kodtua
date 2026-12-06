import { z } from "zod";

const moneyPattern = /^\d+(?:\.\d{1,2})?$/;

const priceSchema = z
  .union([
    z.number().finite().transform((value) => value.toString()),
    z.string().trim().max(32)
  ])
  .superRefine((value, context) => {
    if (!moneyPattern.test(value)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "price must be a non-negative amount with at most two decimal places"
      });
      return;
    }

    const integerPart = value.split(".")[0] ?? "";
    const significantIntegerPart = integerPart.replace(/^0+(?=\d)/, "");
    if (significantIntegerPart.length > 8) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "price exceeds the maximum supported amount"
      });
    }
  });

const ticketCategoryFields = {
  name: z.string().trim().min(1, "name cannot be empty").max(100),
  price: priceSchema,
  currency: z.string().regex(/^[A-Z]{3}$/, "currency must be a three-letter uppercase code").optional(),
  totalSeats: z.number().int().nonnegative().nullable().optional(),
  availableSeats: z.number().int().nonnegative().nullable().optional()
};

export function hasValidSeatAvailability(
  totalSeats: number | null | undefined,
  availableSeats: number | null | undefined
): boolean {
  return (
    totalSeats === null ||
    totalSeats === undefined ||
    availableSeats === null ||
    availableSeats === undefined ||
    availableSeats <= totalSeats
  );
}

export const createTicketCategorySchema = z.object(ticketCategoryFields).strict();

export const updateTicketCategorySchema = z
  .object(ticketCategoryFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided"
  });

export const ticketCategoryIdParamsSchema = z.object({
  id: z.string().uuid()
});

export const concertIdParamsSchema = z.object({
  concertId: z.string().uuid()
});

export const ticketCategorySortBySchema = z.enum([
  "name",
  "price",
  "createdAt",
  "updatedAt"
]);

export const listTicketCategoriesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: ticketCategorySortBySchema.default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc")
  })
  .strict();

export type CreateTicketCategoryInput = z.infer<typeof createTicketCategorySchema>;
export type UpdateTicketCategoryInput = z.infer<typeof updateTicketCategorySchema>;
export type ListTicketCategoriesQuery = z.infer<
  typeof listTicketCategoriesQuerySchema
>;
export interface TicketCategorySeatCounts {
  totalSeats: number | null;
  availableSeats: number | null;
}
