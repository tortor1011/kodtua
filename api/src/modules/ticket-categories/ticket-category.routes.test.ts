import { Prisma, type TicketCategory } from "@concert/database";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import type {
  TicketCategoryRepositoryPort
} from "./ticket-category.repository.js";
import type {
  CreateTicketCategoryInput,
  ListTicketCategoriesQuery,
  TicketCategorySeatCounts,
  UpdateTicketCategoryInput
} from "./ticket-category.schema.js";

const firstConcertId = "550e8400-e29b-41d4-a716-446655440000";
const secondConcertId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";
const vipId = "7ba7b810-9dad-41d1-80b4-00c04fd430c8";
const standardId = "7ba7b811-9dad-41d1-80b4-00c04fd430c8";
const otherConcertCategoryId = "7ba7b812-9dad-41d1-80b4-00c04fd430c8";

function category(
  id: string,
  concertId: string,
  name: string,
  price: string,
  totalSeats: number | null,
  availableSeats: number | null
): TicketCategory {
  const timestamp = new Date("2026-01-01T00:00:00.000Z");
  return {
    id,
    concertId,
    name,
    price: new Prisma.Decimal(price),
    currency: "THB",
    totalSeats,
    availableSeats,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

class InMemoryTicketCategoryRepository implements TicketCategoryRepositoryPort {
  readonly concertIds = new Set([firstConcertId, secondConcertId]);
  categories: TicketCategory[] = [
    category(vipId, firstConcertId, "VIP", "8500.00", 500, 450),
    category(standardId, firstConcertId, "Standard", "2500.00", 1000, 900),
    category(otherConcertCategoryId, secondConcertId, "Other VIP", "9000.00", 300, 250)
  ];

  async concertExists(concertId: string): Promise<boolean> {
    return this.concertIds.has(concertId);
  }

  async list(concertId: string, query: ListTicketCategoriesQuery) {
    const matches = this.categories
      .filter((item) => item.concertId === concertId)
      .sort((left, right) => {
        const leftValue = left[query.sortBy];
        const rightValue = right[query.sortBy];
        let comparison: number;
        if (leftValue instanceof Prisma.Decimal && rightValue instanceof Prisma.Decimal) {
          comparison = leftValue.comparedTo(rightValue);
        } else if (leftValue instanceof Date && rightValue instanceof Date) {
          comparison = leftValue.getTime() - rightValue.getTime();
        } else {
          comparison = String(leftValue ?? "").localeCompare(String(rightValue ?? ""));
        }
        return query.sortOrder === "asc" ? comparison : -comparison;
      });

    return {
      categories: matches.slice(
        (query.page - 1) * query.limit,
        query.page * query.limit
      ),
      total: matches.length
    };
  }

  async findById(id: string): Promise<TicketCategory | null> {
    return this.categories.find((item) => item.id === id) ?? null;
  }

  async create(
    concertId: string,
    data: CreateTicketCategoryInput
  ): Promise<TicketCategory> {
    const timestamp = new Date("2026-01-02T00:00:00.000Z");
    const created: TicketCategory = {
      id: "7ba7b813-9dad-41d1-80b4-00c04fd430c8",
      concertId,
      name: data.name,
      price: new Prisma.Decimal(data.price),
      currency: data.currency ?? "THB",
      totalSeats: data.totalSeats ?? null,
      availableSeats: data.availableSeats ?? null,
      createdAt: timestamp,
      updatedAt: timestamp
    };
    this.categories.push(created);
    return created;
  }

  async update(
    id: string,
    data: UpdateTicketCategoryInput,
    validateFinalSeatCounts: (seats: TicketCategorySeatCounts) => void
  ): Promise<TicketCategory | null> {
    const index = this.categories.findIndex((item) => item.id === id);
    const current = this.categories[index];
    if (!current) {
      return null;
    }

    validateFinalSeatCounts({
      totalSeats: data.totalSeats === undefined ? current.totalSeats : data.totalSeats,
      availableSeats:
        data.availableSeats === undefined
          ? current.availableSeats
          : data.availableSeats
    });

    const updated: TicketCategory = {
      ...current,
      ...data,
      price:
        data.price === undefined
          ? current.price
          : new Prisma.Decimal(data.price),
      updatedAt: new Date()
    };
    this.categories[index] = updated;
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const before = this.categories.length;
    this.categories = this.categories.filter((item) => item.id !== id);
    return this.categories.length < before;
  }
}

describe("Ticket Category API integration", () => {
  let repository: InMemoryTicketCategoryRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryTicketCategoryRepository();
    app = createApp({
      corsOrigin: "http://localhost:3000",
      disableRequestLogging: true,
      ticketCategoryRepository: repository
    });
  });

  it("creates a valid category, applies the THB default, and retrieves it", async () => {
    const created = await request(app)
      .post(`/api/concerts/${firstConcertId}/ticket-categories`)
      .send({
        name: "Balcony",
        price: 1800.5,
        totalSeats: 200,
        availableSeats: 180
      });

    expect(created.status).toBe(201);
    expect(created.body.data.currency).toBe("THB");
    expect(created.body.data.price).toBe("1800.5");

    const details = await request(app).get(
      `/api/ticket-categories/${created.body.data.id}`
    );
    expect(details.status).toBe(200);
    expect(details.body.data.name).toBe("Balcony");
  });

  it("rejects invalid fields and invalid seat availability", async () => {
    const invalidPayloads = [
      { name: "  ", price: 100 },
      { name: "VIP", price: -1 },
      { name: "VIP", price: "100.001" },
      { name: "VIP", price: 100, currency: "usd" },
      { name: "VIP", price: 100, currency: "USDE" },
      { name: "VIP", price: 100, totalSeats: -1 },
      { name: "VIP", price: 100, availableSeats: -1 },
      { id: vipId, name: "VIP", price: 100 }
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(`/api/concerts/${firstConcertId}/ticket-categories`)
        .send(payload);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    const invalidSeats = await request(app)
      .post(`/api/concerts/${firstConcertId}/ticket-categories`)
      .send({ name: "Too Many", price: 100, totalSeats: 10, availableSeats: 11 });
    expect(invalidSeats.body.error.code).toBe("INVALID_SEAT_AVAILABILITY");
  });

  it("returns CONCERT_NOT_FOUND when the parent concert does not exist", async () => {
    const missingConcertId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

    const created = await request(app)
      .post(`/api/concerts/${missingConcertId}/ticket-categories`)
      .send({ name: "VIP", price: 100 });
    expect(created.status).toBe(404);
    expect(created.body.error.code).toBe("CONCERT_NOT_FOUND");

    const listed = await request(app).get(
      `/api/concerts/${missingConcertId}/ticket-categories`
    );
    expect(listed.status).toBe(404);
    expect(listed.body.error.code).toBe("CONCERT_NOT_FOUND");
  });

  it("lists only the requested concert categories with sorting and pagination", async () => {
    const response = await request(app).get(
      `/api/concerts/${firstConcertId}/ticket-categories?page=1&limit=1&sortBy=price&sortOrder=asc`
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe(standardId);
    expect(response.body.data[0].concertId).toBe(firstConcertId);
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2
    });

    const secondPage = await request(app).get(
      `/api/concerts/${firstConcertId}/ticket-categories?page=2&limit=1`
    );
    expect(secondPage.body.data).toHaveLength(1);
    expect(secondPage.body.meta.total).toBe(2);
  });

  it("rejects invalid list parameters and parent IDs", async () => {
    for (const query of [
      "?page=0",
      "?limit=101",
      "?sortBy=concertId",
      "?sortOrder=sideways"
    ]) {
      const response = await request(app).get(
        `/api/concerts/${firstConcertId}/ticket-categories${query}`
      );
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    const invalidId = await request(app).get(
      "/api/concerts/not-a-uuid/ticket-categories"
    );
    expect(invalidId.status).toBe(400);
  });

  it("updates supplied fields and preserves omitted fields", async () => {
    const response = await request(app)
      .patch(`/api/ticket-categories/${vipId}`)
      .send({
        name: "VIP Plus",
        price: "9999.95",
        currency: "USD",
        totalSeats: 400,
        availableSeats: 350
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: "VIP Plus",
      price: "9999.95",
      currency: "USD",
      totalSeats: 400,
      availableSeats: 350,
      concertId: firstConcertId
    });

    const partial = await request(app)
      .patch(`/api/ticket-categories/${vipId}`)
      .send({ name: "VIP Updated" });
    expect(partial.body.data.name).toBe("VIP Updated");
    expect(partial.body.data.price).toBe("9999.95");
    expect(partial.body.data.currency).toBe("USD");
    expect(partial.body.data.availableSeats).toBe(350);
  });

  it("rejects an invalid final seat state and leaves the category unchanged", async () => {
    const empty = await request(app)
      .patch(`/api/ticket-categories/${vipId}`)
      .send({});
    expect(empty.status).toBe(400);

    const response = await request(app)
      .patch(`/api/ticket-categories/${vipId}`)
      .send({ totalSeats: 400 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_SEAT_AVAILABILITY");
    const existing = await repository.findById(vipId);
    expect(existing?.totalSeats).toBe(500);
    expect(existing?.availableSeats).toBe(450);

    const validAdjustment = await request(app)
      .patch(`/api/ticket-categories/${vipId}`)
      .send({ totalSeats: 400, availableSeats: 400 });
    expect(validAdjustment.status).toBe(200);
  });

  it("keeps concurrent seat updates from leaving invalid values", async () => {
    const [lowerTotal, lowerAvailable] = await Promise.all([
      request(app).patch(`/api/ticket-categories/${vipId}`).send({ totalSeats: 400 }),
      request(app)
        .patch(`/api/ticket-categories/${vipId}`)
        .send({ availableSeats: 350 })
    ]);

    expect([lowerTotal.status, lowerAvailable.status].sort()).toEqual([200, 400]);
    const finalCategory = await repository.findById(vipId);
    expect(finalCategory?.availableSeats).toBeLessThanOrEqual(
      finalCategory?.totalSeats ?? Number.MAX_SAFE_INTEGER
    );
  });

  it("returns 404 for missing categories and deletes only the selected category", async () => {
    const missingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const missing = await request(app).get(`/api/ticket-categories/${missingId}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("TICKET_CATEGORY_NOT_FOUND");
    const invalidId = await request(app).get("/api/ticket-categories/not-a-uuid");
    expect(invalidId.status).toBe(400);

    const deleted = await request(app).delete(
      `/api/ticket-categories/${otherConcertCategoryId}`
    );
    expect(deleted.status).toBe(200);
    expect(await repository.concertExists(secondConcertId)).toBe(true);

    const missingAfterDelete = await request(app).delete(
      `/api/ticket-categories/${otherConcertCategoryId}`
    );
    expect(missingAfterDelete.status).toBe(404);
    expect(missingAfterDelete.body.error.code).toBe("TICKET_CATEGORY_NOT_FOUND");
  });
});
