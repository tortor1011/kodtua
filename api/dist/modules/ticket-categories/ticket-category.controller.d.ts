import type { RequestHandler } from "express";
import { TicketCategoryService } from "./ticket-category.service.js";
export declare function createTicketCategoryController(service?: TicketCategoryService): {
    list: RequestHandler;
    create: RequestHandler;
    get: RequestHandler;
    update: RequestHandler;
    delete: RequestHandler;
};
