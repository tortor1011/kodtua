import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodType, ZodTypeDef } from "zod";
import { ApiError } from "../lib/errors.js";
import type { ValidatedRequestData, ValidationIssue } from "../types/api.js";

export interface ValidationSchemas<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown
> {
  body?: ZodType<TBody, ZodTypeDef, unknown>;
  query?: ZodType<TQuery, ZodTypeDef, unknown>;
  params?: ZodType<TParams, ZodTypeDef, unknown>;
}

export function validateRequest<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown
>(schemas: ValidationSchemas<TBody, TQuery, TParams>): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const issues: ValidationIssue[] = [];
    const validated: ValidatedRequestData<TBody, TQuery, TParams> = {
      body: req.body as TBody,
      query: req.query as TQuery,
      params: req.params as TParams
    };

    const targets = [
      { location: "body" as const, schema: schemas.body, input: req.body },
      { location: "query" as const, schema: schemas.query, input: req.query },
      { location: "params" as const, schema: schemas.params, input: req.params }
    ];

    for (const target of targets) {
      if (!target.schema) {
        continue;
      }
      const result = target.schema.safeParse(target.input);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            location: target.location,
            path: issue.path.join(".") || target.location,
            message: issue.message
          });
        }
      } else {
        validated[target.location] = result.data as never;
      }
    }

    if (issues.length > 0) {
      next(ApiError.validation("Validation failed", issues));
      return;
    }

    res.locals.validated = validated;
    next();
  };
}

export function getValidated<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown
>(res: Response): ValidatedRequestData<TBody, TQuery, TParams> {
  if (!res.locals.validated) {
    throw ApiError.internal("Validated request data is not available");
  }
  return res.locals.validated as ValidatedRequestData<TBody, TQuery, TParams>;
}
