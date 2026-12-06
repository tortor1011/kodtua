import type { Concert } from "@concert/database";
import { buildPaginationMeta } from "../../lib/response.js";
import { ApiError } from "../../lib/errors.js";
import type { PaginationMeta } from "../../types/api.js";
import type {
  CreateConcertInput,
  ListConcertsQuery,
  UpdateConcertInput
} from "./concert.schema.js";
import {
  ConcertRepository,
  type ConcertRepositoryPort
} from "./concert.repository.js";

export interface ListedConcerts {
  concerts: Concert[];
  meta: PaginationMeta;
}

export class ConcertService {
  constructor(
    private readonly repository: ConcertRepositoryPort = new ConcertRepository()
  ) {}

  async list(query: ListConcertsQuery): Promise<ListedConcerts> {
    const result = await this.repository.list(query);
    return {
      concerts: result.concerts,
      meta: buildPaginationMeta(query.page, query.limit, result.total)
    };
  }

  async get(id: string): Promise<Concert> {
    const concert = await this.repository.findById(id);
    if (!concert) {
      throw ApiError.concertNotFound();
    }
    return concert;
  }

  create(data: CreateConcertInput): Promise<Concert> {
    return this.repository.create(data);
  }

  async update(id: string, data: UpdateConcertInput): Promise<Concert> {
    const concert = await this.repository.update(id, data);
    if (!concert) {
      throw ApiError.concertNotFound();
    }
    return concert;
  }

  async delete(id: string): Promise<void> {
    const result = await this.repository.delete(id);
    if (result === "not_found") {
      throw ApiError.concertNotFound();
    }
    if (result === "has_history") {
      throw ApiError.concertHasHistory();
    }
  }
}
