import type { RequestHandler } from "express";
import { sendCreated, sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import type {
  CreateTicketCategoryInput,
  ListTicketCategoriesQuery,
  UpdateTicketCategoryInput
} from "./ticket-category.schema.js";
import { TicketCategoryService } from "./ticket-category.service.js";

export function createTicketCategoryController(
  service: TicketCategoryService = new TicketCategoryService()
): {
  list: RequestHandler;
  create: RequestHandler;
  get: RequestHandler;
  update: RequestHandler;
  delete: RequestHandler;
} {
  return {
    list: async (_request, response) => {
      const { params, query } = getValidated<
        unknown,
        ListTicketCategoriesQuery,
        { concertId: string }
      >(response);
      const result = await service.list(params.concertId, query);
      sendSuccess(response, {
        data: result.categories,
        message: "Ticket categories retrieved successfully",
        meta: result.meta
      });
    },
    create: async (_request, response) => {
      const { body, params } = getValidated<
        CreateTicketCategoryInput,
        unknown,
        { concertId: string }
      >(response);
      const category = await service.create(params.concertId, body);
      sendCreated(response, {
        data: category,
        message: "Ticket category created successfully"
      });
    },
    get: async (_request, response) => {
      const { params } = getValidated<
        unknown,
        unknown,
        { id: string }
      >(response);
      const category = await service.get(params.id);
      sendSuccess(response, {
        data: category,
        message: "Ticket category retrieved successfully"
      });
    },
    update: async (_request, response) => {
      const { body, params } = getValidated<
        UpdateTicketCategoryInput,
        unknown,
        { id: string }
      >(response);
      const category = await service.update(params.id, body);
      sendSuccess(response, {
        data: category,
        message: "Ticket category updated successfully"
      });
    },
    delete: async (_request, response) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(response);
      await service.delete(params.id);
      sendSuccess(response, {
        data: null,
        message: "Ticket category deleted successfully"
      });
    }
  };
}
