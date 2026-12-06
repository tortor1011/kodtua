import { Router } from "express";
import type { TicketCategoryRepositoryPort } from "./ticket-category.repository.js";
export declare function createTicketCategoryRouter(repository?: TicketCategoryRepositoryPort): Router;
