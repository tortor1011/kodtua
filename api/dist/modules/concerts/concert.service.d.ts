import type { Concert } from "@concert/database";
import type { PaginationMeta } from "../../types/api.js";
import type { CreateConcertInput, ListConcertsQuery, UpdateConcertInput } from "./concert.schema.js";
import { type ConcertRepositoryPort } from "./concert.repository.js";
export interface ListedConcerts {
    concerts: Concert[];
    meta: PaginationMeta;
}
export declare class ConcertService {
    private readonly repository;
    constructor(repository?: ConcertRepositoryPort);
    list(query: ListConcertsQuery): Promise<ListedConcerts>;
    get(id: string): Promise<Concert>;
    create(data: CreateConcertInput): Promise<Concert>;
    update(id: string, data: UpdateConcertInput): Promise<Concert>;
    delete(id: string): Promise<void>;
}
