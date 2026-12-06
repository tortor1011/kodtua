import { type Concert, type PrismaClient } from "@concert/database";
import type { CreateConcertInput, ListConcertsQuery, UpdateConcertInput } from "./concert.schema.js";
export interface ConcertListResult {
    concerts: Concert[];
    total: number;
}
export type DeleteConcertResult = "deleted" | "not_found" | "has_history";
export interface ConcertRepositoryPort {
    list(query: ListConcertsQuery): Promise<ConcertListResult>;
    findById(id: string): Promise<Concert | null>;
    create(data: CreateConcertInput): Promise<Concert>;
    update(id: string, data: UpdateConcertInput): Promise<Concert | null>;
    delete(id: string): Promise<DeleteConcertResult>;
}
export declare class ConcertRepository implements ConcertRepositoryPort {
    private readonly prisma?;
    constructor(prisma?: PrismaClient | undefined);
    private get client();
    list(query: ListConcertsQuery): Promise<ConcertListResult>;
    findById(id: string): Promise<Concert | null>;
    create(data: CreateConcertInput): Promise<Concert>;
    update(id: string, data: UpdateConcertInput): Promise<Concert | null>;
    delete(id: string): Promise<DeleteConcertResult>;
}
