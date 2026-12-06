import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import {
  concertIdParamsSchema,
  createTicketCategorySchema,
  listTicketCategoriesQuerySchema,
  ticketCategoryIdParamsSchema,
  updateTicketCategorySchema
} from "./ticket-category.schema.js";
import type { TicketCategoryRepositoryPort } from "./ticket-category.repository.js";
import { createTicketCategoryController } from "./ticket-category.controller.js";
import { TicketCategoryService } from "./ticket-category.service.js";

export function createTicketCategoryRouter(
  repository?: TicketCategoryRepositoryPort
): Router {
  const router = Router();
  const controller = createTicketCategoryController(
    new TicketCategoryService(repository)
  );

  router.get(
    "/concerts/:concertId/ticket-categories",
    validateRequest({
      params: concertIdParamsSchema,
      query: listTicketCategoriesQuerySchema
    }),
    controller.list
  );
  router.post(
    "/concerts/:concertId/ticket-categories",
    validateRequest({
      params: concertIdParamsSchema,
      body: createTicketCategorySchema
    }),
    controller.create
  );
  router.get(
    "/ticket-categories/:id",
    validateRequest({ params: ticketCategoryIdParamsSchema }),
    controller.get
  );
  router.patch(
    "/ticket-categories/:id",
    validateRequest({
      params: ticketCategoryIdParamsSchema,
      body: updateTicketCategorySchema
    }),
    controller.update
  );
  router.delete(
    "/ticket-categories/:id",
    validateRequest({ params: ticketCategoryIdParamsSchema }),
    controller.delete
  );

  return router;
}
