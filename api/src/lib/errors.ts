import type { ApiErrorCode } from "../types/api.js";

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(options: {
    statusCode: number;
    code: ApiErrorCode;
    message: string;
    details?: unknown;
    isOperational?: boolean;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
    this.isOperational = options.isOperational ?? true;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  static validation(message = "Validation failed", details?: unknown): ApiError {
    return new ApiError({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message,
      details
    });
  }

  static notFound(message = "Requested resource was not found"): ApiError {
    return new ApiError({
      statusCode: 404,
      code: "RESOURCE_NOT_FOUND",
      message
    });
  }

  static concertNotFound(): ApiError {
    return new ApiError({
      statusCode: 404,
      code: "CONCERT_NOT_FOUND",
      message: "Concert not found"
    });
  }

  static concertHasHistory(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "CONCERT_HAS_HISTORY",
      message: "Concert cannot be deleted because it has automation history"
    });
  }

  static ticketCategoryNotFound(): ApiError {
    return new ApiError({
      statusCode: 404,
      code: "TICKET_CATEGORY_NOT_FOUND",
      message: "Ticket category not found"
    });
  }

  static invalidSeatAvailability(): ApiError {
    return new ApiError({
      statusCode: 400,
      code: "INVALID_SEAT_AVAILABILITY",
      message: "availableSeats cannot exceed totalSeats"
    });
  }

  static conflict(message = "Resource conflict", details?: unknown): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "CONFLICT",
      message,
      details
    });
  }

  static internal(message = "Internal server error"): ApiError {
    return new ApiError({
      statusCode: 500,
      code: "INTERNAL_SERVER_ERROR",
      message,
      isOperational: false
    });
  }
}

export function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "postgresql://[redacted]")
    .replace(/rediss?:\/\/[^\s]+/gi, "redis://[redacted]")
    .replace(/(bearer\s+)[a-z0-9._-]+/gi, "$1[redacted]")
    .replace(/((?:password|secret|token|apikey|api_key)\s*[=:]\s*)[^\s,;]+/gi, "$1[redacted]");
}
