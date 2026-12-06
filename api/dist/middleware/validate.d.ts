import type { RequestHandler, Response } from "express";
import type { ZodType, ZodTypeDef } from "zod";
import type { ValidatedRequestData } from "../types/api.js";
export interface ValidationSchemas<TBody = unknown, TQuery = unknown, TParams = unknown> {
    body?: ZodType<TBody, ZodTypeDef, unknown>;
    query?: ZodType<TQuery, ZodTypeDef, unknown>;
    params?: ZodType<TParams, ZodTypeDef, unknown>;
}
export declare function validateRequest<TBody = unknown, TQuery = unknown, TParams = unknown>(schemas: ValidationSchemas<TBody, TQuery, TParams>): RequestHandler;
export declare function getValidated<TBody = unknown, TQuery = unknown, TParams = unknown>(res: Response): ValidatedRequestData<TBody, TQuery, TParams>;
