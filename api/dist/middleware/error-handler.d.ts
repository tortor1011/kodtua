import type { NextFunction, Request, Response } from "express";
export declare function notFoundHandler(req: Request, _res: Response, next: NextFunction): void;
export declare function globalErrorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void;
