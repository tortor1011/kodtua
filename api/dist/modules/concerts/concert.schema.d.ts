import { z } from "zod";
export declare const createConcertSchema: z.ZodObject<{
    name: z.ZodString;
    artist: z.ZodString;
    venue: z.ZodString;
    description: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    imageUrl: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    officialUrl: z.ZodString;
    saleStartsAt: z.ZodOptional<z.ZodNullable<z.ZodEffects<z.ZodString, Date, string>>>;
    eventDate: z.ZodOptional<z.ZodNullable<z.ZodEffects<z.ZodString, Date, string>>>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        UPCOMING: "UPCOMING";
        ON_SALE: "ON_SALE";
        SOLD_OUT: "SOLD_OUT";
        CANCELLED: "CANCELLED";
        COMPLETED: "COMPLETED";
    }>>;
}, "strict", z.ZodTypeAny, {
    name: string;
    artist: string;
    venue: string;
    officialUrl: string;
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    saleStartsAt?: Date | null | undefined;
    eventDate?: Date | null | undefined;
}, {
    name: string;
    artist: string;
    venue: string;
    officialUrl: string;
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    saleStartsAt?: string | null | undefined;
    eventDate?: string | null | undefined;
}>;
export declare const updateConcertSchema: z.ZodEffects<z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    artist: z.ZodOptional<z.ZodString>;
    venue: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodString>>>;
    imageUrl: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodString>>>;
    officialUrl: z.ZodOptional<z.ZodString>;
    saleStartsAt: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodEffects<z.ZodString, Date, string>>>>;
    eventDate: z.ZodOptional<z.ZodOptional<z.ZodNullable<z.ZodEffects<z.ZodString, Date, string>>>>;
    status: z.ZodOptional<z.ZodOptional<z.ZodNativeEnum<{
        UPCOMING: "UPCOMING";
        ON_SALE: "ON_SALE";
        SOLD_OUT: "SOLD_OUT";
        CANCELLED: "CANCELLED";
        COMPLETED: "COMPLETED";
    }>>>;
}, "strict", z.ZodTypeAny, {
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    name?: string | undefined;
    artist?: string | undefined;
    venue?: string | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    officialUrl?: string | undefined;
    saleStartsAt?: Date | null | undefined;
    eventDate?: Date | null | undefined;
}, {
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    name?: string | undefined;
    artist?: string | undefined;
    venue?: string | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    officialUrl?: string | undefined;
    saleStartsAt?: string | null | undefined;
    eventDate?: string | null | undefined;
}>, {
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    name?: string | undefined;
    artist?: string | undefined;
    venue?: string | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    officialUrl?: string | undefined;
    saleStartsAt?: Date | null | undefined;
    eventDate?: Date | null | undefined;
}, {
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    name?: string | undefined;
    artist?: string | undefined;
    venue?: string | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    officialUrl?: string | undefined;
    saleStartsAt?: string | null | undefined;
    eventDate?: string | null | undefined;
}>;
export declare const concertIdParamsSchema: z.ZodObject<{
    id: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
}, {
    id: string;
}>;
export declare const concertSortBySchema: z.ZodEnum<["createdAt", "updatedAt", "name", "artist", "saleStartsAt", "eventDate"]>;
export declare const listConcertsQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
    search: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNativeEnum<{
        UPCOMING: "UPCOMING";
        ON_SALE: "ON_SALE";
        SOLD_OUT: "SOLD_OUT";
        CANCELLED: "CANCELLED";
        COMPLETED: "COMPLETED";
    }>>;
    sortBy: z.ZodDefault<z.ZodEnum<["createdAt", "updatedAt", "name", "artist", "saleStartsAt", "eventDate"]>>;
    sortOrder: z.ZodDefault<z.ZodEnum<["asc", "desc"]>>;
}, "strict", z.ZodTypeAny, {
    limit: number;
    page: number;
    sortBy: "name" | "artist" | "saleStartsAt" | "eventDate" | "createdAt" | "updatedAt";
    sortOrder: "asc" | "desc";
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    search?: string | undefined;
}, {
    status?: "UPCOMING" | "ON_SALE" | "SOLD_OUT" | "CANCELLED" | "COMPLETED" | undefined;
    search?: string | undefined;
    limit?: number | undefined;
    page?: number | undefined;
    sortBy?: "name" | "artist" | "saleStartsAt" | "eventDate" | "createdAt" | "updatedAt" | undefined;
    sortOrder?: "asc" | "desc" | undefined;
}>;
export type CreateConcertInput = z.infer<typeof createConcertSchema>;
export type UpdateConcertInput = z.infer<typeof updateConcertSchema>;
export type ListConcertsQuery = z.infer<typeof listConcertsQuerySchema>;
