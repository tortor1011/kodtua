export class ApiError extends Error {
    statusCode;
    code;
    details;
    isOperational;
    constructor(options) {
        super(options.message);
        this.name = "ApiError";
        this.statusCode = options.statusCode;
        this.code = options.code;
        this.details = options.details;
        this.isOperational = options.isOperational ?? true;
        Object.setPrototypeOf(this, new.target.prototype);
    }
    static validation(message = "Validation failed", details) {
        return new ApiError({
            statusCode: 400,
            code: "VALIDATION_ERROR",
            message,
            details
        });
    }
    static notFound(message = "Requested resource was not found") {
        return new ApiError({
            statusCode: 404,
            code: "RESOURCE_NOT_FOUND",
            message
        });
    }
    static concertNotFound() {
        return new ApiError({
            statusCode: 404,
            code: "CONCERT_NOT_FOUND",
            message: "Concert not found"
        });
    }
    static concertHasHistory() {
        return new ApiError({
            statusCode: 409,
            code: "CONCERT_HAS_HISTORY",
            message: "Concert cannot be deleted because it has automation history"
        });
    }
    static ticketCategoryNotFound() {
        return new ApiError({
            statusCode: 404,
            code: "TICKET_CATEGORY_NOT_FOUND",
            message: "Ticket category not found"
        });
    }
    static invalidSeatAvailability() {
        return new ApiError({
            statusCode: 400,
            code: "INVALID_SEAT_AVAILABILITY",
            message: "availableSeats cannot exceed totalSeats"
        });
    }
    static conflict(message = "Resource conflict", details) {
        return new ApiError({
            statusCode: 409,
            code: "CONFLICT",
            message,
            details
        });
    }
    static internal(message = "Internal server error") {
        return new ApiError({
            statusCode: 500,
            code: "INTERNAL_SERVER_ERROR",
            message,
            isOperational: false
        });
    }
}
export function sanitizeErrorMessage(message) {
    return message
        .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "postgresql://[redacted]")
        .replace(/rediss?:\/\/[^\s]+/gi, "redis://[redacted]")
        .replace(/(bearer\s+)[a-z0-9._-]+/gi, "$1[redacted]")
        .replace(/((?:password|secret|token|apikey|api_key)\s*[=:]\s*)[^\s,;]+/gi, "$1[redacted]");
}
//# sourceMappingURL=errors.js.map