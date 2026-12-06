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
    static automationTaskNotFound() {
        return new ApiError({
            statusCode: 404,
            code: "AUTOMATION_TASK_NOT_FOUND",
            message: "Automation task not found"
        });
    }
    static invalidTicketCategory() {
        return new ApiError({
            statusCode: 400,
            code: "INVALID_TICKET_CATEGORY",
            message: "Ticket category must belong to the task's concert"
        });
    }
    static invalidTaskTransition(currentState, requestedTargetState) {
        return new ApiError({
            statusCode: 409,
            code: "INVALID_TASK_TRANSITION",
            message: "Automation task cannot transition to the requested state",
            details: { currentState, requestedTargetState }
        });
    }
    static taskHasHistory() {
        return new ApiError({
            statusCode: 409,
            code: "TASK_HAS_HISTORY",
            message: "Automation task cannot be deleted because it has run history"
        });
    }
    static taskNotMutable() {
        return new ApiError({
            statusCode: 409,
            code: "TASK_NOT_MUTABLE",
            message: "Terminal automation tasks cannot be updated"
        });
    }
    static scheduledAtNotMutable() {
        return new ApiError({
            statusCode: 409,
            code: "SCHEDULED_AT_NOT_MUTABLE",
            message: "scheduledAt can only be changed on IDLE or SCHEDULED tasks"
        });
    }
    static automationRunNotFound() {
        return new ApiError({
            statusCode: 404,
            code: "AUTOMATION_RUN_NOT_FOUND",
            message: "Automation run not found"
        });
    }
    static notificationNotFound() {
        return new ApiError({
            statusCode: 404,
            code: "NOTIFICATION_NOT_FOUND",
            message: "Notification not found"
        });
    }
    static taskRunNotEligible() {
        return new ApiError({
            statusCode: 409,
            code: "TASK_RUN_NOT_ELIGIBLE",
            message: "Automation task is not eligible to start a run"
        });
    }
    static taskRunAlreadyActive() {
        return new ApiError({
            statusCode: 409,
            code: "TASK_RUN_ALREADY_ACTIVE",
            message: "Automation task already has an active run"
        });
    }
    static invalidAutomationConfig() {
        return new ApiError({
            statusCode: 409,
            code: "INVALID_AUTOMATION_CONFIG",
            message: "Automation task configuration must be a JSON object"
        });
    }
    static queueEnqueueFailed(runId) {
        return new ApiError({
            statusCode: 503,
            code: "QUEUE_ENQUEUE_FAILED",
            message: "Automation run could not be queued",
            details: { runId }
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