import type {
  ApiSuccessResponse,
  PaginationMeta,
  ValidationIssue
} from "@concert/shared";

export type ApiErrorKind = "http" | "network" | "response";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly code: string;
  readonly details: unknown;
  readonly validationDetails: readonly ValidationIssue[];
  readonly requestId: string | null;

  constructor(options: {
    kind: ApiErrorKind;
    status: number | null;
    code: string;
    message: string;
    details?: unknown;
    requestId?: string | null;
    validationDetails?: readonly ValidationIssue[];
    cause?: unknown;
  }) {
    super(options.message, { cause: options.cause });
    this.name = "ApiError";
    this.kind = options.kind;
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.requestId = options.requestId ?? null;
    this.validationDetails = options.validationDetails ?? [];
  }

  get userMessage(): string {
    if (this.kind === "network") {
      return "Unable to connect to the service. Check your connection and try again.";
    }
    if (this.kind === "response") {
      return "The service returned an unexpected response. Please try again later.";
    }
    if (this.status === 404) {
      return "The requested resource could not be found.";
    }
    if (this.status === 409) {
      return "This action conflicts with the resource's current state.";
    }
    if (this.status !== null && this.status >= 500) {
      return "The service encountered a problem. Please try again later.";
    }
    return this.message;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function apiErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    return error.userMessage;
  }
  if (
    error instanceof Error &&
    error.message.startsWith("NEXT_PUBLIC_API_URL ")
  ) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export type ApiResponse<TData> = ApiSuccessResponse<TData>;
export type { PaginationMeta };
