import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";

describe("health endpoints", () => {
  it("GET /health returns 200", async () => {
    const app = createApp({ corsOrigin: "http://localhost:3000" });
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.service).toBe("concert-booking-api");
    expect(response.body.status).toBe("healthy");
  });

  it("GET /health/database returns 200 when database is healthy", async () => {
    const app = createApp({
      corsOrigin: "http://localhost:3000",
      healthDeps: {
        checkDatabase: async () => ({ healthy: true, latencyMs: 3 })
      }
    });

    const response = await request(app).get("/health/database");
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.dependency).toBe("postgresql");
    expect(response.body.status).toBe("healthy");
  });

  it("GET /health/database returns 503 when database is unhealthy", async () => {
    const app = createApp({
      corsOrigin: "http://localhost:3000",
      healthDeps: {
        checkDatabase: async () => ({
          healthy: false,
          latencyMs: 5,
          error: "Connection refused"
        })
      }
    });

    const response = await request(app).get("/health/database");
    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.status).toBe("unhealthy");
    expect(response.body.error).toBe("Connection refused");
  });

  it("GET /health/redis returns 200 when redis is healthy", async () => {
    const app = createApp({
      corsOrigin: "http://localhost:3000",
      healthDeps: {
        checkRedis: async () => ({ healthy: true, latencyMs: 1 })
      }
    });

    const response = await request(app).get("/health/redis");
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.dependency).toBe("redis");
    expect(response.body.status).toBe("healthy");
  });

  it("GET /health/redis returns 503 when redis is unhealthy", async () => {
    const app = createApp({
      corsOrigin: "http://localhost:3000",
      healthDeps: {
        checkRedis: async () => ({
          healthy: false,
          latencyMs: 4,
          error: "ECONNREFUSED"
        })
      }
    });

    const response = await request(app).get("/health/redis");
    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.status).toBe("unhealthy");
  });
});
