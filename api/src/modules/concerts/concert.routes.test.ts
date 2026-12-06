import type { Concert } from "@concert/database";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import type {
  ConcertRepositoryPort,
  DeleteConcertResult
} from "./concert.repository.js";
import type {
  CreateConcertInput,
  ListConcertsQuery,
  UpdateConcertInput
} from "./concert.schema.js";

const firstId = "550e8400-e29b-41d4-a716-446655440000";
const secondId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";
const thirdId = "6ba7b811-9dad-41d1-80b4-00c04fd430c8";

function concert(
  id: string,
  name: string,
  artist: string,
  venue: string,
  status: Concert["status"] = "UPCOMING"
): Concert {
  const timestamp = new Date("2026-01-01T00:00:00.000Z");
  return {
    id,
    name,
    artist,
    venue,
    description: null,
    imageUrl: null,
    officialUrl: "https://example.com/tickets",
    saleStartsAt: null,
    eventDate: null,
    status,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

class InMemoryConcertRepository implements ConcertRepositoryPort {
  concerts: Concert[] = [
    concert(firstId, "World Tour 2027", "Example Artist", "Bangkok Arena"),
    concert(secondId, "Acoustic Night", "World Singer", "Chiang Mai Hall", "ON_SALE"),
    concert(thirdId, "City Festival", "Local Band", "World Plaza")
  ];
  deleteResult: DeleteConcertResult = "deleted";
  lastListQuery: ListConcertsQuery | undefined;

  async list(query: ListConcertsQuery) {
    this.lastListQuery = query;
    let matches = [...this.concerts];
    if (query.status) {
      matches = matches.filter((item) => item.status === query.status);
    }
    if (query.search) {
      const search = query.search.toLowerCase();
      matches = matches.filter((item) =>
        [item.name, item.artist, item.venue].some((value) =>
          value.toLowerCase().includes(search)
        )
      );
    }
    matches.sort((left, right) => {
      const a = left[query.sortBy];
      const b = right[query.sortBy];
      const comparison =
        a instanceof Date && b instanceof Date
          ? a.getTime() - b.getTime()
          : String(a ?? "").localeCompare(String(b ?? ""));
      return query.sortOrder === "asc" ? comparison : -comparison;
    });

    return {
      concerts: matches.slice((query.page - 1) * query.limit, query.page * query.limit),
      total: matches.length
    };
  }

  async findById(id: string) {
    return this.concerts.find((item) => item.id === id) ?? null;
  }

  async create(data: CreateConcertInput) {
    const timestamp = new Date("2026-01-02T00:00:00.000Z");
    const created: Concert = {
      id: "7ba7b810-9dad-41d1-80b4-00c04fd430c8",
      description: null,
      imageUrl: null,
      saleStartsAt: null,
      eventDate: null,
      status: "UPCOMING",
      createdAt: timestamp,
      updatedAt: timestamp,
      ...data
    };
    this.concerts.push(created);
    return created;
  }

  async update(id: string, data: UpdateConcertInput) {
    const index = this.concerts.findIndex((item) => item.id === id);
    if (index < 0) {
      return null;
    }
    const existing = this.concerts[index];
    if (!existing) {
      return null;
    }
    const updated = { ...existing, ...data, updatedAt: new Date() };
    this.concerts[index] = updated;
    return updated;
  }

  async delete(id: string): Promise<DeleteConcertResult> {
    if (!this.concerts.some((item) => item.id === id)) {
      return "not_found";
    }
    if (this.deleteResult === "deleted") {
      this.concerts = this.concerts.filter((item) => item.id !== id);
    }
    return this.deleteResult;
  }
}

describe("Concert API integration", () => {
  let repository: InMemoryConcertRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryConcertRepository();
    app = createApp({
      corsOrigin: "http://localhost:3000",
      disableRequestLogging: true,
      concertRepository: repository
    });
  });

  it("creates a concert and retrieves details", async () => {
    const created = await request(app)
      .post("/api/concerts")
      .send({
        name: "World Tour 2027",
        artist: "Example Artist",
        venue: "Bangkok Arena",
        officialUrl: "https://example.com/tickets",
        saleStartsAt: "2027-01-15T10:00:00.000Z",
        eventDate: "2027-03-20T19:00:00.000Z"
      });

    expect(created.status).toBe(201);
    expect(created.body.message).toBe("Concert created successfully");
    expect(created.body.data.status).toBe("UPCOMING");
    expect(created.body.data.saleStartsAt).toBe("2027-01-15T10:00:00.000Z");

    const details = await request(app).get(`/api/concerts/${firstId}`);
    expect(details.status).toBe(200);
    expect(details.body.data.id).toBe(firstId);
  });

  it("rejects missing required fields, invalid URLs, dates, enum values, and protected keys", async () => {
    const cases = [
      { body: { artist: "Artist", venue: "Venue", officialUrl: "https://example.com" } },
      {
        body: {
          name: "Concert",
          artist: "Artist",
          venue: "Venue",
          officialUrl: "not-a-url"
        }
      },
      {
        body: {
          name: "Concert",
          artist: "Artist",
          venue: "Venue",
          officialUrl: "https://example.com",
          eventDate: "not-a-date"
        }
      },
      {
        body: {
          name: "Concert",
          artist: "Artist",
          venue: "Venue",
          officialUrl: "https://example.com",
          status: "UNKNOWN"
        }
      },
      {
        body: {
          id: firstId,
          name: "Concert",
          artist: "Artist",
          venue: "Venue",
          officialUrl: "https://example.com"
        }
      }
    ];

    for (const testCase of cases) {
      const response = await request(app).post("/api/concerts").send(testCase.body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("returns a specific not-found response for a missing concert", async () => {
    const response = await request(app).get(
      "/api/concerts/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    );
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("CONCERT_NOT_FOUND");
  });

  it("searches all concert text fields, filters, sorts, and paginates", async () => {
    const nameSearch = await request(app).get("/api/concerts?search=TOUR");
    expect(nameSearch.body.data).toHaveLength(1);
    const artistSearch = await request(app).get("/api/concerts?search=SINGER");
    expect(artistSearch.body.data).toHaveLength(1);
    const venueSearch = await request(app).get("/api/concerts?search=PLAZA");
    expect(venueSearch.body.data).toHaveLength(1);

    const filtered = await request(app).get(
      "/api/concerts?status=ON_SALE&page=1&limit=1&sortBy=name&sortOrder=asc"
    );
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].id).toBe(secondId);
    expect(filtered.body.meta).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1
    });
    expect(repository.lastListQuery?.sortBy).toBe("name");
    expect(repository.lastListQuery?.sortOrder).toBe("asc");

    const page = await request(app).get("/api/concerts?page=2&limit=1");
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta.total).toBe(3);
    expect(page.body.meta.totalPages).toBe(3);
  });

  it("rejects invalid pagination and sort fields", async () => {
    for (const query of [
      "?page=0",
      "?page=1.5",
      "?limit=101",
      "?limit=0",
      "?sortBy=id",
      "?sortOrder=random"
    ]) {
      const response = await request(app).get(`/api/concerts${query}`);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("updates only provided fields and rejects empty or missing updates", async () => {
    const updated = await request(app)
      .patch(`/api/concerts/${firstId}`)
      .send({ name: "Renamed Tour" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Renamed Tour");
    expect(updated.body.data.artist).toBe("Example Artist");

    const empty = await request(app).patch(`/api/concerts/${firstId}`).send({});
    expect(empty.status).toBe(400);

    const missing = await request(app)
      .patch("/api/concerts/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
      .send({ name: "Missing" });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("CONCERT_NOT_FOUND");
  });

  it("validates path IDs and protects automation history from deletion", async () => {
    const invalidId = await request(app).get("/api/concerts/not-a-uuid");
    expect(invalidId.status).toBe(400);

    repository.deleteResult = "has_history";
    const protectedDelete = await request(app).delete(`/api/concerts/${firstId}`);
    expect(protectedDelete.status).toBe(409);
    expect(protectedDelete.body.error.code).toBe("CONCERT_HAS_HISTORY");
    expect(await repository.findById(firstId)).not.toBeNull();

    repository.deleteResult = "deleted";
    const deleted = await request(app).delete(`/api/concerts/${firstId}`);
    expect(deleted.status).toBe(200);
    expect(await repository.findById(firstId)).toBeNull();

    const missing = await request(app).delete(`/api/concerts/${firstId}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("CONCERT_NOT_FOUND");
  });
});
