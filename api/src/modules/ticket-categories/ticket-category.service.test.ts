import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/errors.js";
import type { TicketCategoryRepositoryPort } from "./ticket-category.repository.js";
import { TicketCategoryService } from "./ticket-category.service.js";

function createRepository(
  overrides: Partial<TicketCategoryRepositoryPort> = {}
): TicketCategoryRepositoryPort {
  return {
    concertExists: vi.fn().mockResolvedValue(true),
    list: vi.fn().mockResolvedValue({ categories: [], total: 0 }),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    update: vi.fn().mockResolvedValue(null),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides
  };
}

describe("TicketCategoryService", () => {
  it("rejects creation for a missing Concert", async () => {
    const repository = createRepository({
      concertExists: vi.fn().mockResolvedValue(false)
    });
    const service = new TicketCategoryService(repository);

    await expect(
      service.create("missing", { name: "VIP", price: "10" })
    ).rejects.toMatchObject({ code: "CONCERT_NOT_FOUND" });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("returns the dedicated error for invalid create seat counts", async () => {
    const service = new TicketCategoryService(createRepository());

    await expect(
      service.create("concert-id", {
        name: "VIP",
        price: "10",
        totalSeats: 10,
        availableSeats: 11
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_SEAT_AVAILABILITY"
    });
  });

  it("maps invalid final seat counts to INVALID_SEAT_AVAILABILITY during update", async () => {
    const repository = createRepository({
      update: vi.fn((_id, _data, validate) => {
        validate({ totalSeats: 400, availableSeats: 450 });
        return Promise.resolve(null);
      })
    });
    const service = new TicketCategoryService(repository);
    const update = service.update("category-id", { totalSeats: 400 });

    await expect(update).rejects.toBeInstanceOf(ApiError);
    await expect(update).rejects.toMatchObject({
      code: "INVALID_SEAT_AVAILABILITY"
    });
  });
});
