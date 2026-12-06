import type { TicketCategory } from "@concert/database";
import { buildPaginationMeta } from "../../lib/response.js";
import { ApiError } from "../../lib/errors.js";
import type { PaginationMeta } from "../../types/api.js";
import {
  hasValidSeatAvailability,
  type CreateTicketCategoryInput,
  type ListTicketCategoriesQuery,
  type TicketCategorySeatCounts,
  type UpdateTicketCategoryInput
} from "./ticket-category.schema.js";
import {
  TicketCategoryRepository,
  type TicketCategoryRepositoryPort
} from "./ticket-category.repository.js";

export interface ListedTicketCategories {
  categories: TicketCategory[];
  meta: PaginationMeta;
}

export class TicketCategoryService {
  constructor(
    private readonly repository: TicketCategoryRepositoryPort =
      new TicketCategoryRepository()
  ) {}

  async list(
    concertId: string,
    query: ListTicketCategoriesQuery
  ): Promise<ListedTicketCategories> {
    if (!(await this.repository.concertExists(concertId))) {
      throw ApiError.concertNotFound();
    }
    const result = await this.repository.list(concertId, query);
    return {
      categories: result.categories,
      meta: buildPaginationMeta(query.page, query.limit, result.total)
    };
  }

  async get(id: string): Promise<TicketCategory> {
    const category = await this.repository.findById(id);
    if (!category) {
      throw ApiError.ticketCategoryNotFound();
    }
    return category;
  }

  async create(
    concertId: string,
    data: CreateTicketCategoryInput
  ): Promise<TicketCategory> {
    if (!(await this.repository.concertExists(concertId))) {
      throw ApiError.concertNotFound();
    }
    if (!hasValidSeatAvailability(data.totalSeats, data.availableSeats)) {
      throw ApiError.invalidSeatAvailability();
    }
    return this.repository.create(concertId, data);
  }

  async update(
    id: string,
    data: UpdateTicketCategoryInput
  ): Promise<TicketCategory> {
    const category = await this.repository.update(
      id,
      data,
      (seats) => this.validateFinalSeatCounts(seats)
    );
    if (!category) {
      throw ApiError.ticketCategoryNotFound();
    }
    return category;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.repository.delete(id))) {
      throw ApiError.ticketCategoryNotFound();
    }
  }

  private validateFinalSeatCounts(seats: TicketCategorySeatCounts): void {
    if (!hasValidSeatAvailability(seats.totalSeats, seats.availableSeats)) {
      throw ApiError.invalidSeatAvailability();
    }
  }
}
