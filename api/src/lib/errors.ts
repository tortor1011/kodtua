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

  static automationTaskNotFound(): ApiError {
    return new ApiError({
      statusCode: 404,
      code: "AUTOMATION_TASK_NOT_FOUND",
      message: "Automation task not found"
    });
  }

  static invalidTicketCategory(): ApiError {
    return new ApiError({
      statusCode: 400,
      code: "INVALID_TICKET_CATEGORY",
      message: "Ticket category must belong to the task's concert"
    });
  }

  static invalidTaskTransition(
    currentState: string,
    requestedTargetState: string
  ): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "INVALID_TASK_TRANSITION",
      message: "Automation task cannot transition to the requested state",
      details: { currentState, requestedTargetState }
    });
  }

  static taskHasHistory(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "TASK_HAS_HISTORY",
      message: "Automation task cannot be deleted because it has run history"
    });
  }

  static taskNotMutable(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "TASK_NOT_MUTABLE",
      message: "Terminal automation tasks cannot be updated"
    });
  }

  static scheduledAtNotMutable(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "SCHEDULED_AT_NOT_MUTABLE",
      message: "scheduledAt can only be changed on IDLE or SCHEDULED tasks"
    });
  }

  static automationRunNotFound(): ApiError {
    return new ApiError({
      statusCode: 404,
      code: "AUTOMATION_RUN_NOT_FOUND",
      message: "Automation run not found"
    });
  }

  static notificationNotFound(): ApiError {
    return new ApiError({
      statusCode: 404,
      code: "NOTIFICATION_NOT_FOUND",
      message: "Notification not found"
    });
  }

  static taskRunNotEligible(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "TASK_RUN_NOT_ELIGIBLE",
      message: "Automation task is not eligible to start a run"
    });
  }

  static taskRunAlreadyActive(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "TASK_RUN_ALREADY_ACTIVE",
      message: "Automation task already has an active run"
    });
  }

  static invalidAutomationConfig(): ApiError {
    return new ApiError({
      statusCode: 409,
      code: "INVALID_AUTOMATION_CONFIG",
      message: "Automation task configuration must be a JSON object"
    });
  }

  static queueEnqueueFailed(runId: string): ApiError {
    return new ApiError({
      statusCode: 503,
      code: "QUEUE_ENQUEUE_FAILED",
      message: "Automation run could not be queued",
      details: { runId }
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
