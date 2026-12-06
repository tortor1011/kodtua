import type { RequestHandler } from "express";
import { ConcertService } from "./concert.service.js";
export declare function createConcertController(service?: ConcertService): {
    list: RequestHandler;
    get: RequestHandler;
    create: RequestHandler;
    update: RequestHandler;
    delete: RequestHandler;
};
