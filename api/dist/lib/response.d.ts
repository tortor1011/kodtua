import type { Response } from "express";
import type { ApiErrorCode, ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from "../types/api.js";
export declare function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta;
export declare function sendSuccess<TData>(res: Response, options: {
    data: TData;
    message?: string;
    statusCode?: number;
    meta?: PaginationMeta | null;
}): Response<ApiSuccessResponse<TData>>;
export declare function sendCreated<TData>(res: Response, options: {
    data: TData;
    message?: string;
    meta?: PaginationMeta | null;
}): Response<ApiSuccessResponse<TData>>;
export declare function sendError(res: Response, options: {
    statusCode: number;
    code: ApiErrorCode;
    message: string;
    details?: unknown;
}): Response<ApiErrorResponse>;
