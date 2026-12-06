import type { TicketCategory } from "@concert/database";
import type { PaginationMeta } from "../../types/api.js";
import { type CreateTicketCategoryInput, type ListTicketCategoriesQuery, type UpdateTicketCategoryInput } from "./ticket-category.schema.js";
import { type TicketCategoryRepositoryPort } from "./ticket-category.repository.js";
export interface ListedTicketCategories {
    categories: TicketCategory[];
    meta: PaginationMeta;
}
export declare class TicketCategoryService {
    private readonly repository;
    constructor(repository?: TicketCategoryRepositoryPort);
    list(concertId: string, query: ListTicketCategoriesQuery): Promise<ListedTicketCategories>;
    get(id: string): Promise<TicketCategory>;
    create(concertId: string, data: CreateTicketCategoryInput): Promise<TicketCategory>;
    update(id: string, data: UpdateTicketCategoryInput): Promise<TicketCategory>;
    delete(id: string): Promise<void>;
    private validateFinalSeatCounts;
}
