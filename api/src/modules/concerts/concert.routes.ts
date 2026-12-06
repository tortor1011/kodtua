import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import type { ConcertRepositoryPort } from "./concert.repository.js";
import {
  concertIdParamsSchema,
  createConcertSchema,
  listConcertsQuerySchema,
  updateConcertSchema
} from "./concert.schema.js";
import { createConcertController } from "./concert.controller.js";
import { ConcertService } from "./concert.service.js";

export function createConcertRouter(
  repository?: ConcertRepositoryPort
): Router {
  const router = Router();
  const service = new ConcertService(repository);
  const controller = createConcertController(service);

  router.get("/", validateRequest({ query: listConcertsQuerySchema }), controller.list);
  router.get("/:id", validateRequest({ params: concertIdParamsSchema }), controller.get);
  router.post("/", validateRequest({ body: createConcertSchema }), controller.create);
  router.patch(
    "/:id",
    validateRequest({
      params: concertIdParamsSchema,
      body: updateConcertSchema
    }),
    controller.update
  );
  router.delete("/:id", validateRequest({ params: concertIdParamsSchema }), controller.delete);

  return router;
}
