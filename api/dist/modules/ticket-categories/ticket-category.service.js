import { buildPaginationMeta } from "../../lib/response.js";
import { ApiError } from "../../lib/errors.js";
import { hasValidSeatAvailability } from "./ticket-category.schema.js";
import { TicketCategoryRepository } from "./ticket-category.repository.js";
export class TicketCategoryService {
    repository;
    constructor(repository = new TicketCategoryRepository()) {
        this.repository = repository;
    }
    async list(concertId, query) {
        if (!(await this.repository.concertExists(concertId))) {
            throw ApiError.concertNotFound();
        }
        const result = await this.repository.list(concertId, query);
        return {
            categories: result.categories,
            meta: buildPaginationMeta(query.page, query.limit, result.total)
        };
    }
    async get(id) {
        const category = await this.repository.findById(id);
        if (!category) {
            throw ApiError.ticketCategoryNotFound();
        }
        return category;
    }
    async create(concertId, data) {
        if (!(await this.repository.concertExists(concertId))) {
            throw ApiError.concertNotFound();
        }
        if (!hasValidSeatAvailability(data.totalSeats, data.availableSeats)) {
            throw ApiError.invalidSeatAvailability();
        }
        return this.repository.create(concertId, data);
    }
    async update(id, data) {
        const category = await this.repository.update(id, data, (seats) => this.validateFinalSeatCounts(seats));
        if (!category) {
            throw ApiError.ticketCategoryNotFound();
        }
        return category;
    }
    async delete(id) {
        if (!(await this.repository.delete(id))) {
            throw ApiError.ticketCategoryNotFound();
        }
    }
    validateFinalSeatCounts(seats) {
        if (!hasValidSeatAvailability(seats.totalSeats, seats.availableSeats)) {
            throw ApiError.invalidSeatAvailability();
        }
    }
}
//# sourceMappingURL=ticket-category.service.js.map