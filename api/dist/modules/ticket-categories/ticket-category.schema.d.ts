import { z } from "zod";
export declare function hasValidSeatAvailability(totalSeats: number | null | undefined, availableSeats: number | null | undefined): boolean;
export declare const createTicketCategorySchema: z.ZodObject<{
    name: z.ZodString;
    price: z.ZodEffects<z.ZodUnion<[z.ZodEffects<z.ZodNumber, string, number>, z.ZodString]>, string, string | number>;
    currency: z.ZodOptional<z.ZodString>;
    totalSeats: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    availableSeats: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
}, "strict", z.ZodTypeAny, {
    name: string;
    price: string;
    currency?: string | undefined;
    totalSeats?: number | null | undefined;
    availableSeats?: number | null | undefined;
}, {
    name: string;
    price: string | number;
    currency?: string | undefined;
    totalSeats?: number | null | undefined;
    availableSeats?: number | null | undefined;
}>;
export declare const updateTicketCategorySchema: z.ZodEffects<z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    price: z.ZodOptional<z.ZodEffects<z.ZodUnion<[z.ZodEffects<z.ZodNumber, string, number>, z.ZodString]>, string, string | number>>;
    currency: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    totalSeats: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodNumber>>>;
    availableSeats: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodNumber>>>;
}, "strict", z.ZodTypeAny, {
    name?: string | undefined;
    price?: string | undefined;
    currency?: string | undefined;
    totalSeats?: number | null | undefined;
    availableSeats?: number | null | undefined;
}, {
    name?: string | undefined;
    price?: string | number | undefined;
    currency?: string | undefined;
    totalSeats?: number | null | undefined;
    availableSeats?: number | null | undefined;
}>, {
    name?: string | undefined;
    price?: string | undefined;
    currency?: string | undefined;
    totalSeats?: number | null | undefined;
    availableSeats?: number | null | undefined;
}, {
    name?: string | undefined;
    price?: string | number | undefined;
    currency?: string | undefined;
    totalSeats?: number | null | undefined;
    availableSeats?: number | null | undefined;
}>;
export declare const ticketCategoryIdParamsSchema: z.ZodObject<{
    id: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
}, {
    id: string;
}>;
export declare const concertIdParamsSchema: z.ZodObject<{
    concertId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    concertId: string;
}, {
    concertId: string;
}>;
export declare const ticketCategorySortBySchema: z.ZodEnum<["name", "price", "createdAt", "updatedAt"]>;
export declare const listTicketCategoriesQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
    sortBy: z.ZodDefault<z.ZodEnum<["name", "price", "createdAt", "updatedAt"]>>;
    sortOrder: z.ZodDefault<z.ZodEnum<["asc", "desc"]>>;
}, "strict", z.ZodTypeAny, {
    page: number;
    limit: number;
    sortBy: "name" | "createdAt" | "updatedAt" | "price";
    sortOrder: "asc" | "desc";
}, {
    page?: number | undefined;
    limit?: number | undefined;
    sortBy?: "name" | "createdAt" | "updatedAt" | "price" | undefined;
    sortOrder?: "asc" | "desc" | undefined;
}>;
export type CreateTicketCategoryInput = z.infer<typeof createTicketCategorySchema>;
export type UpdateTicketCategoryInput = z.infer<typeof updateTicketCategorySchema>;
export type ListTicketCategoriesQuery = z.infer<typeof listTicketCategoriesQuerySchema>;
export interface TicketCategorySeatCounts {
    totalSeats: number | null;
    availableSeats: number | null;
}
