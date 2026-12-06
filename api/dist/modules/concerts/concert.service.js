import { buildPaginationMeta } from "../../lib/response.js";
import { ApiError } from "../../lib/errors.js";
import { ConcertRepository } from "./concert.repository.js";
export class ConcertService {
    repository;
    constructor(repository = new ConcertRepository()) {
        this.repository = repository;
    }
    async list(query) {
        const result = await this.repository.list(query);
        return {
            concerts: result.concerts,
            meta: buildPaginationMeta(query.page, query.limit, result.total)
        };
    }
    async get(id) {
        const concert = await this.repository.findById(id);
        if (!concert) {
            throw ApiError.concertNotFound();
        }
        return concert;
    }
    create(data) {
        return this.repository.create(data);
    }
    async update(id, data) {
        const concert = await this.repository.update(id, data);
        if (!concert) {
            throw ApiError.concertNotFound();
        }
        return concert;
    }
    async delete(id) {
        const result = await this.repository.delete(id);
        if (result === "not_found") {
            throw ApiError.concertNotFound();
        }
        if (result === "has_history") {
            throw ApiError.concertHasHistory();
        }
    }
}
//# sourceMappingURL=concert.service.js.map