import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/errors.js";
import type { ConcertRepositoryPort } from "./concert.repository.js";
import { ConcertService } from "./concert.service.js";

function createRepository(): ConcertRepositoryPort {
  return {
    list: vi.fn().mockResolvedValue({ concerts: [], total: 0 }),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    update: vi.fn().mockResolvedValue(null),
    delete: vi.fn().mockResolvedValue("deleted")
  };
}

describe("ConcertService", () => {
  it("builds pagination metadata from the repository count", async () => {
    const repository = createRepository();
    vi.mocked(repository.list).mockResolvedValue({
      concerts: [],
      total: 25
    });
    const service = new ConcertService(repository);

    const result = await service.list({
      page: 2,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc"
    });

    expect(result.meta).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3
    });
  });

  it("uses the concert-specific not-found error for missing records", async () => {
    const service = new ConcertService(createRepository());

    await expect(service.get("missing")).rejects.toMatchObject({
      statusCode: 404,
      code: "CONCERT_NOT_FOUND"
    });
  });

  it("uses the concert-specific not-found error for missing updates", async () => {
    const service = new ConcertService(createRepository());
    const update = service.update("missing", { name: "Changed" });

    await expect(update).rejects.toBeInstanceOf(ApiError);
    await expect(update).rejects.toMatchObject({
      code: "CONCERT_NOT_FOUND"
    });
  });

  it("rejects deletion when the repository reports protected automation history", async () => {
    const repository = createRepository();
    vi.mocked(repository.delete).mockResolvedValue("has_history");
    const service = new ConcertService(repository);

    await expect(service.delete("concert-id")).rejects.toMatchObject({
      statusCode: 409,
      code: "CONCERT_HAS_HISTORY"
    });
  });

  it("allows deletion when the repository reports no protected history", async () => {
    const service = new ConcertService(createRepository());
    await expect(service.delete("concert-id")).resolves.toBeUndefined();
  });
});
