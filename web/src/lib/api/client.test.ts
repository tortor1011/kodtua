import { describe, expect, it } from "vitest";
import { notificationPreferencesSchema } from "@concert/shared";
import { ApiError, apiErrorMessage } from "./errors";
import { createApiClient } from "./client";

function successResponse(data: unknown, meta: unknown = null) {
  return new Response(
    JSON.stringify({ success: true, message: "OK", data, meta }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}

describe("API client", () => {
  it("parses successful envelopes and retains pagination metadata", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async () => successResponse(["concert"], {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1
      })
    });

    await expect(client.get<string[]>("/api/concerts")).resolves.toEqual({
      success: true,
      message: "OK",
      data: ["concert"],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 }
    });
  });

  it("serializes query values, omitting nullish values", async () => {
    let requestedUrl: URL | undefined;
    const client = createApiClient({
      baseUrl: "http://localhost:4000/",
      fetcher: async (input) => {
        requestedUrl = new URL(input.toString());
        return successResponse([]);
      }
    });

    await client.get<string[]>("/api/concerts", {
      query: { page: 2, search: "live music", available: true, unused: null }
    });

    expect(requestedUrl?.pathname).toBe("/api/concerts");
    expect(requestedUrl?.searchParams.get("page")).toBe("2");
    expect(requestedUrl?.searchParams.get("search")).toBe("live music");
    expect(requestedUrl?.searchParams.get("available")).toBe("true");
    expect(requestedUrl?.searchParams.has("unused")).toBe(false);
  });

  it("preserves backend status, validation details, and request id", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async () => new Response(JSON.stringify({
        success: false,
        message: "Validation failed",
        error: {
          code: "VALIDATION_ERROR",
          details: [{ location: "body", path: "name", message: "name is required" }]
        }
      }), {
        status: 400,
        headers: { "X-Request-Id": "request-123" }
      })
    });

    await expect(client.post("/api/concerts", {})).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      requestId: "request-123",
      validationDetails: [
        { location: "body", path: "name", message: "name is required" }
      ]
    });
  });

  it("maps network failures to a safe user message", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async () => {
        throw new TypeError("fetch failed");
      }
    });

    try {
      await client.get("/api/health");
      throw new Error("Expected the request to fail.");
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(ApiError);
      expect(apiErrorMessage(error)).toContain("Unable to connect");
    }
  });

  it("explains missing API base URL configuration", () => {
    expect(
      apiErrorMessage(
        new Error("NEXT_PUBLIC_API_URL must be set before making API requests.")
      )
    ).toContain("NEXT_PUBLIC_API_URL must be set");
  });

  it("returns undefined for successful empty responses", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async () => new Response(null, { status: 204 })
    });

    await expect(client.delete("/api/concerts/1")).resolves.toBeUndefined();
  });

  it("does not expose server error details in user-facing messages", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async () => new Response(JSON.stringify({
        success: false,
        message: "Internal server error",
        error: { code: "INTERNAL_SERVER_ERROR", details: "private diagnostic" }
      }), { status: 500 })
    });

    try {
      await client.get("/api/health");
      throw new Error("Expected the request to fail.");
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(ApiError);
      expect(apiErrorMessage(error)).not.toContain("private diagnostic");
      expect(apiErrorMessage(error)).toContain("try again later");
    }
  });

  it("maps missing resources and state conflicts to safe messages", async () => {
    for (const [status, code, message] of [
      [404, "CONCERT_NOT_FOUND", "could not be found"],
      [409, "INVALID_TASK_TRANSITION", "conflicts with"]
    ] as const) {
      const client = createApiClient({
        baseUrl: "http://localhost:4000",
        fetcher: async () => new Response(JSON.stringify({
          success: false,
          message: "Backend detail",
          error: { code }
        }), { status })
      });

      try {
        await client.get("/api/resource");
        throw new Error("Expected the request to fail.");
      } catch (error: unknown) {
        expect(error).toBeInstanceOf(ApiError);
        expect(apiErrorMessage(error)).toContain(message);
      }
    }
  });

  it("rejects data that does not match the endpoint contract", async () => {
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async () => successResponse({ unexpected: true })
    });

    await expect(client.get("/api/preferences", {
      dataSchema: notificationPreferencesSchema
    })).rejects.toMatchObject({
      kind: "response",
      code: "INVALID_RESPONSE"
    });
  });

  it("uses the requested HTTP methods and JSON body", async () => {
    const requests: Array<{ method: string; body: string | null }> = [];
    const client = createApiClient({
      baseUrl: "http://localhost:4000",
      fetcher: async (_input, init) => {
        requests.push({
          method: init?.method ?? "GET",
          body: typeof init?.body === "string" ? init.body : null
        });
        return successResponse(null);
      }
    });

    await client.get("/api/item");
    await client.post("/api/item", { name: "new" });
    await client.patch("/api/item/1", { name: "updated" });
    await client.delete("/api/item/1");

    expect(requests).toEqual([
      { method: "GET", body: null },
      { method: "POST", body: "{\"name\":\"new\"}" },
      { method: "PATCH", body: "{\"name\":\"updated\"}" },
      { method: "DELETE", body: null }
    ]);
  });
});
