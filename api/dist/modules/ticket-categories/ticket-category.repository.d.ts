import { type PrismaClient, type TicketCategory } from "@concert/database";
import type { CreateTicketCategoryInput, ListTicketCategoriesQuery, TicketCategorySeatCounts, UpdateTicketCategoryInput } from "./ticket-category.schema.js";
export interface TicketCategoryListResult {
    categories: TicketCategory[];
    total: number;
}
export interface TicketCategoryRepositoryPort {
    concertExists(concertId: string): Promise<boolean>;
    list(concertId: string, query: ListTicketCategoriesQuery): Promise<TicketCategoryListResult>;
    findById(id: string): Promise<TicketCategory | null>;
    create(concertId: string, data: CreateTicketCategoryInput): Promise<TicketCategory>;
    update(id: string, data: UpdateTicketCategoryInput, validateFinalSeatCounts: (seats: TicketCategorySeatCounts) => void): Promise<TicketCategory | null>;
    delete(id: string): Promise<boolean>;
}
export declare class TicketCategoryRepository implements TicketCategoryRepositoryPort {
    private readonly prisma?;
    constructor(prisma?: PrismaClient | undefined);
    private get client();
    concertExists(concertId: string): Promise<boolean>;
    list(concertId: string, query: ListTicketCategoriesQuery): Promise<TicketCategoryListResult>;
    findById(id: string): Promise<TicketCategory | null>;
    create(concertId: string, data: CreateTicketCategoryInput): Promise<TicketCategory>;
    update(id: string, data: UpdateTicketCategoryInput, validateFinalSeatCounts: (seats: TicketCategorySeatCounts) => void): Promise<TicketCategory | null>;
    delete(id: string): Promise<boolean>;
}
