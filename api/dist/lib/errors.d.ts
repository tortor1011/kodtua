import type { ApiErrorCode } from "../types/api.js";
export declare class ApiError extends Error {
    readonly statusCode: number;
    readonly code: ApiErrorCode;
    readonly details?: unknown;
    readonly isOperational: boolean;
    constructor(options: {
        statusCode: number;
        code: ApiErrorCode;
        message: string;
        details?: unknown;
        isOperational?: boolean;
    });
    static validation(message?: string, details?: unknown): ApiError;
    static notFound(message?: string): ApiError;
    static concertNotFound(): ApiError;
    static concertHasHistory(): ApiError;
    static ticketCategoryNotFound(): ApiError;
    static invalidSeatAvailability(): ApiError;
    static conflict(message?: string, details?: unknown): ApiError;
    static internal(message?: string): ApiError;
}
export declare function sanitizeErrorMessage(message: string): string;
