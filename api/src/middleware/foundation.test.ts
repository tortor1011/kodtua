import request from "supertest";
import { Prisma } from "@concert/database";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createApp } from "../app.js";
import { ApiError } from "../lib/errors.js";
import { sendSuccess } from "../lib/response.js";
import { getValidated, validateRequest } from "./validate.js";

function createTestApp(
  registerExtraRoutes?: Parameters<typeof createApp>[0]["registerExtraRoutes"],
  disableRequestLogging = true
) {
  return createApp({
    corsOrigin: "http://localhost:3000",
    disableRequestLogging,
    registerExtraRoutes
  });
}

describe("API foundation middleware", () => {
  it("generates X-Request-Id when missing and preserves safe incoming X-Request-Id", async () => {
    const app = createTestApp();

    const res1 = await request(app).get("/health");
    expect(res1.status).toBe(200);
    expect(res1.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );

    const res2 = await request(app)
      .get("/health")
      .set("x-request-id", "custom-req-123");
    expect(res2.headers["x-request-id"]).toBe("custom-req-123");
  });

  it("logs HTTP requests with method, path, statusCode, durationMs, and requestId", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const app = createTestApp(undefined, false);

    await request(app)
      .get("/health?token=secret-query-value")
      .set("x-request-id", "log-req-1");

    expect(logSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(String(logSpy.mock.calls[0]?.[0])) as Record<
      string,
      unknown
    >;
    expect(logged.type).toBe("http_request");
    expect(logged.requestId).toBe("log-req-1");
    expect(logged.method).toBe("GET");
    expect(logged.path).toBe("/health");
    expect(logged.statusCode).toBe(200);
    expect(typeof logged.durationMs).toBe("number");
    expect(JSON.stringify(logged)).not.toContain("secret-query-value");
    logSpy.mockRestore();
  });

  it("returns 404 RESOURCE_NOT_FOUND for unknown routes", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createTestApp();

    const response = await request(app).get("/does-not-exist");
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Route GET /does-not-exist not found",
      error: {
        code: "RESOURCE_NOT_FOUND"
      }
    });
    errSpy.mockRestore();
  });

  it("validates body, query, and params with Zod middleware", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const bodySchema = z.object({ name: z.string().min(2) });
    const querySchema = z.object({ page: z.coerce.number().int().min(1) });
    const paramsSchema = z.object({ id: z.string().uuid() });

    const app = createTestApp((instance) => {
      instance.post(
        "/items/:id",
        validateRequest({
          body: bodySchema,
          query: querySchema,
          params: paramsSchema
        }),
        (_req, res) => {
          const validated = getValidated<
            z.infer<typeof bodySchema>,
            z.infer<typeof querySchema>,
            z.infer<typeof paramsSchema>
          >(res);
          sendSuccess(res, { data: validated });
        }
      );
    });

    const invalid = await request(app)
      .post("/items/not-a-uuid?page=0")
      .send({ name: "A" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.success).toBe(false);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(Array.isArray(invalid.body.error.details)).toBe(true);
    expect(invalid.body.error.details.length).toBe(3);

    const validId = "550e8400-e29b-41d4-a716-446655440000";
    const valid = await request(app)
      .post(`/items/${validId}?page=2`)
      .send({ name: "Concert" });
    expect(valid.status).toBe(200);
    expect(valid.body.success).toBe(true);
    expect(valid.body.data).toEqual({
      body: { name: "Concert" },
      query: { page: 2 },
      params: { id: validId }
    });
    errSpy.mockRestore();
  });

  it("maps Prisma known request errors to standard API error codes", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createTestApp((instance) => {
      instance.get("/prisma-p2002", async () => {
        throw new Prisma.PrismaClientKnownRequestError("Unique constraint", {
          code: "P2002",
          clientVersion: "6.0.0"
        });
      });
      instance.get("/prisma-p2025", async () => {
        throw new Prisma.PrismaClientKnownRequestError("Record not found", {
          code: "P2025",
          clientVersion: "6.0.0"
        });
      });
    });

    const dup = await request(app).get("/prisma-p2002");
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("CONFLICT");

    const missing = await request(app).get("/prisma-p2025");
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("RESOURCE_NOT_FOUND");
    errSpy.mockRestore();
  });

  it("catches async errors without leaking internal details or credentials", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createTestApp((instance) => {
      instance.get("/boom", async () => {
        throw new Error(
          "Failure connecting to postgresql://postgres:topsecret@db.internal:5432/app"
        );
      });
      instance.get("/api-error", async () => {
        throw ApiError.conflict("Duplicate entry");
      });
    });

    const boom = await request(app).get("/boom");
    expect(boom.status).toBe(500);
    expect(boom.body).toEqual({
      success: false,
      message: "Internal server error",
      error: {
        code: "INTERNAL_SERVER_ERROR"
      }
    });
    expect(JSON.stringify(boom.body)).not.toContain("topsecret");

    const logged = String(errSpy.mock.calls[0]?.[0] ?? "");
    expect(logged).toContain("postgresql://[redacted]");
    expect(logged).not.toContain("topsecret");

    const conflict = await request(app).get("/api-error");
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("CONFLICT");
    errSpy.mockRestore();
  });

  it("handles malformed JSON bodies with 400 VALIDATION_ERROR", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createTestApp();

    const response = await request(app)
      .post("/health")
      .set("Content-Type", "application/json")
      .send("{invalid-json");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.message).toBe("Invalid JSON request body");
    errSpy.mockRestore();
  });
});
