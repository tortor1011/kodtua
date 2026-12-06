import request from "supertest";
import express from "express";
import { describe, expect, it } from "vitest";
import {
  buildPaginationMeta,
  sendCreated,
  sendError,
  sendSuccess
} from "./response.js";

describe("response utilities", () => {
  it("buildPaginationMeta calculates totalPages accurately", () => {
    expect(buildPaginationMeta(2, 10, 35)).toEqual({
      page: 2,
      limit: 10,
      total: 35,
      totalPages: 4
    });
    expect(buildPaginationMeta(1, 10, 0)).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0
    });
  });

  it("sendSuccess returns standard success shape with meta: null by default", async () => {
    const app = express();
    app.get("/ok", (_req, res) => {
      sendSuccess(res, { data: { item: "concert" } });
    });

    const response = await request(app).get("/ok");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Operation completed successfully",
      data: { item: "concert" },
      meta: null
    });
  });

  it("sendCreated returns 201 with pagination meta when provided", async () => {
    const app = express();
    app.post("/created", (_req, res) => {
      sendCreated(res, {
        data: { id: "1" },
        message: "Created",
        meta: buildPaginationMeta(1, 10, 1)
      });
    });

    const response = await request(app).post("/created");
    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Created");
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1
    });
  });

  it("sendError returns standard error shape", async () => {
    const app = express();
    app.get("/err", (_req, res) => {
      sendError(res, {
        statusCode: 409,
        code: "CONFLICT",
        message: "Already exists"
      });
    });

    const response = await request(app).get("/err");
    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      success: false,
      message: "Already exists",
      error: {
        code: "CONFLICT"
      }
    });
  });
});
