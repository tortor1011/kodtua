import type { RequestHandler } from "express";
import { sendCreated, sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import type {
  CreateConcertInput,
  ListConcertsQuery,
  UpdateConcertInput
} from "./concert.schema.js";
import { ConcertService } from "./concert.service.js";

export function createConcertController(
  service: ConcertService = new ConcertService()
): {
  list: RequestHandler;
  get: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  delete: RequestHandler;
} {
  return {
    list: async (_request, response) => {
      const { query } = getValidated<unknown, ListConcertsQuery>(response);
      const result = await service.list(query);
      sendSuccess(response, {
        data: result.concerts,
        message: "Concerts retrieved successfully",
        meta: result.meta
      });
    },
    get: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(response);
      const concert = await service.get(params.id);
      sendSuccess(response, {
        data: concert,
        message: "Concert retrieved successfully"
      });
    },
    create: async (_request, response) => {
      const { body } = getValidated<CreateConcertInput>(response);
      const concert = await service.create(body);
      sendCreated(response, {
        data: concert,
        message: "Concert created successfully"
      });
    },
    update: async (_request, response) => {
      const { body, params } = getValidated<
        UpdateConcertInput,
        unknown,
        { id: string }
      >(response);
      const concert = await service.update(params.id, body);
      sendSuccess(response, {
        data: concert,
        message: "Concert updated successfully"
      });
    },
    delete: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(response);
      await service.delete(params.id);
      sendSuccess(response, {
        data: null,
        message: "Concert deleted successfully"
      });
    }
  };
}
