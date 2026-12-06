import type { Response } from "express";
import type {
  ApiErrorCode,
  ApiErrorResponse,
  ApiSuccessResponse,
  PaginationMeta
} from "../types/api.js";

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  const safeLimit = Math.max(1, limit);
  const safePage = Math.max(1, page);
  const safeTotal = Math.max(0, total);
  return {
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages: safeTotal === 0 ? 0 : Math.ceil(safeTotal / safeLimit)
  };
}

export function sendSuccess<TData>(
  res: Response,
  options: {
    data: TData;
    message?: string;
    statusCode?: number;
    meta?: PaginationMeta | null;
  }
): Response<ApiSuccessResponse<TData>> {
  const payload: ApiSuccessResponse<TData> = {
    success: true,
    message: options.message ?? "Operation completed successfully",
    data: options.data,
    meta: options.meta ?? null
  };

  return res.status(options.statusCode ?? 200).json(payload);
}

export function sendCreated<TData>(
  res: Response,
  options: {
    data: TData;
    message?: string;
    meta?: PaginationMeta | null;
  }
): Response<ApiSuccessResponse<TData>> {
  return sendSuccess(res, {
    ...options,
    statusCode: 201,
    message: options.message ?? "Resource created successfully"
  });
}

export function sendError(
  res: Response,
  options: {
    statusCode: number;
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  }
): Response<ApiErrorResponse> {
  const payload: ApiErrorResponse = {
    success: false,
    message: options.message,
    error: {
      code: options.code,
      ...(options.details !== undefined ? { details: options.details } : {})
    }
  };

  return res.status(options.statusCode).json(payload);
}
