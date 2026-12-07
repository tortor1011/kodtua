import type {
  ApiDataSchema,
  ApiSuccessResponse,
  PaginationMeta,
  ValidationIssue
} from "@concert/shared";
import { getApiBaseUrl } from "../config/environment";
import { ApiError } from "./errors";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParameters = Readonly<Record<string, QueryValue>>;

export interface ApiRequestOptions<TData = unknown> {
  query?: QueryParameters;
  headers?: HeadersInit;
  signal?: AbortSignal;
  dataSchema?: ApiDataSchema<TData>;
}

export interface ApiBodyRequestOptions<TData = unknown>
  extends ApiRequestOptions<TData> {
  body?: unknown;
}

export interface ApiClient {
  get<TData>(
    path: string,
    options?: ApiRequestOptions<TData>
  ): Promise<ApiSuccessResponse<TData> | undefined>;
  post<TData>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions<TData>
  ): Promise<ApiSuccessResponse<TData> | undefined>;
  patch<TData>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions<TData>
  ): Promise<ApiSuccessResponse<TData> | undefined>;
  delete<TData>(
    path: string,
    options?: ApiRequestOptions<TData>
  ): Promise<ApiSuccessResponse<TData> | undefined>;
}

interface ApiClientOptions {
  baseUrl: string | (() => string);
  fetcher?: typeof fetch;
}

interface BackendError {
  code: string | null;
  message: string;
  details: unknown;
  validationDetails: ValidationIssue[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseValidationDetails(details: unknown): ValidationIssue[] {
  if (!Array.isArray(details)) {
    return [];
  }

  return details.flatMap((item): ValidationIssue[] => {
    if (!isRecord(item) || typeof item.path !== "string" || typeof item.message !== "string") {
      return [];
    }
    const location = item.location;
    if (
      location !== "body" &&
      location !== "query" &&
      location !== "params"
    ) {
      return [];
    }
    return [{ location, path: item.path, message: item.message }];
  });
}

function parseBackendError(value: unknown): BackendError {
  if (!isRecord(value)) {
    return {
      code: null,
      message: "The request could not be completed.",
      details: undefined,
      validationDetails: []
    };
  }
  const error = isRecord(value.error) ? value.error : undefined;
  const details = error?.details;
  return {
    code: typeof error?.code === "string" ? error.code : null,
    message: typeof value.message === "string"
      ? value.message
      : "The request could not be completed.",
    details,
    validationDetails: parseValidationDetails(details)
  };
}

function parseResponse<TData>(
  value: unknown,
  status: number,
  requestId: string | null,
  dataSchema?: ApiDataSchema<TData>
): ApiSuccessResponse<TData> {
  if (
    !isRecord(value) ||
    value.success !== true ||
    typeof value.message !== "string" ||
    !("data" in value)
  ) {
    throw new ApiError({
      kind: "response",
      status,
      code: "INVALID_RESPONSE",
      message: "The service returned an invalid success response.",
      requestId
    });
  }

  const rawMeta = value.meta;
  let meta: PaginationMeta | null = null;
  if (rawMeta !== null) {
    if (
      !isRecord(rawMeta) ||
      !Number.isInteger(rawMeta.page) ||
      !Number.isInteger(rawMeta.limit) ||
      !Number.isInteger(rawMeta.total) ||
      !Number.isInteger(rawMeta.totalPages) ||
      Number(rawMeta.page) < 1 ||
      Number(rawMeta.limit) < 1 ||
      Number(rawMeta.total) < 0 ||
      Number(rawMeta.totalPages) < 0
    ) {
      throw new ApiError({
        kind: "response",
        status,
        code: "INVALID_RESPONSE",
        message: "The service returned invalid pagination metadata.",
        requestId
      });
    }
    meta = {
      page: Number(rawMeta.page),
      limit: Number(rawMeta.limit),
      total: Number(rawMeta.total),
      totalPages: Number(rawMeta.totalPages)
    };
  }

  let data: TData;
  if (dataSchema) {
    const result = dataSchema.safeParse(value.data);
    if (!result.success) {
      throw new ApiError({
        kind: "response",
        status,
        code: "INVALID_RESPONSE",
        message: "The service returned data in an unexpected format.",
        requestId,
        cause: result.error
      });
    }
    data = result.data;
  } else {
    data = value.data as TData;
  }

  return {
    success: true,
    message: value.message,
    data,
    meta
  };
}

function fallbackErrorCode(status: number): string {
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 404) return "RESOURCE_NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status >= 500) return "INTERNAL_SERVER_ERROR";
  return "HTTP_ERROR";
}

function buildUrl(baseUrl: string, path: string, query?: QueryParameters): URL {
  const normalizedPath = path.replace(/^\/+/, "");
  const url = new URL(`${baseUrl.replace(/\/+$/, "")}/${normalizedPath}`);
  if (query) {
    for (const [key, rawValue] of Object.entries(query)) {
      if (rawValue !== null && rawValue !== undefined) {
        url.searchParams.append(key, String(rawValue));
      }
    }
  }
  return url;
}

export function createApiClient({
  baseUrl,
  fetcher = fetch
}: ApiClientOptions): ApiClient {
  const request = async <TData>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    options: ApiBodyRequestOptions<TData> = {}
  ): Promise<ApiSuccessResponse<TData> | undefined> => {
    let response: Response;
    const headers = new Headers(options.headers);
    headers.set("Accept", "application/json");
    const init: RequestInit = {
      method,
      headers,
      signal: options.signal
    };
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = JSON.stringify(options.body);
    }

    const currentBaseUrl =
      typeof baseUrl === "function" ? baseUrl() : baseUrl;
    const url = buildUrl(currentBaseUrl, path, options.query);

    try {
      response = await fetcher(url, init);
    } catch (error: unknown) {
      if (error instanceof Error && error.name === "AbortError") {
        throw error;
      }
      if (!(error instanceof TypeError)) {
        throw error;
      }
      throw new ApiError({
        kind: "network",
        status: null,
        code: "NETWORK_ERROR",
        message: "Unable to reach the service.",
        cause: error
      });
    }

    const requestId = response.headers.get("x-request-id");
    const responseText = await response.text();
    if (!responseText.trim()) {
      if (!response.ok) {
        throw new ApiError({
          kind: "http",
          status: response.status,
          code: fallbackErrorCode(response.status),
          message: response.status >= 500
            ? "The service encountered a problem."
            : "The request could not be completed.",
          requestId
        });
      }
      return undefined;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch (error: unknown) {
      throw new ApiError({
        kind: "response",
        status: response.status,
        code: "INVALID_RESPONSE",
        message: "The service returned invalid JSON.",
        requestId,
        cause: error
      });
    }

    if (!response.ok) {
      const backendError = parseBackendError(payload);
      throw new ApiError({
        kind: "http",
        status: response.status,
        code: backendError.code ?? fallbackErrorCode(response.status),
        message: backendError.message,
        details: backendError.details,
        validationDetails: backendError.validationDetails,
        requestId
      });
    }

    return parseResponse(payload, response.status, requestId, options.dataSchema);
  };

  return {
    get: <TData>(path: string, options?: ApiRequestOptions<TData>) =>
      request<TData>("GET", path, options),
    post: <TData>(
      path: string,
      body?: unknown,
      options?: ApiRequestOptions<TData>
    ) => request<TData>("POST", path, { ...options, body }),
    patch: <TData>(
      path: string,
      body?: unknown,
      options?: ApiRequestOptions<TData>
    ) => request<TData>("PATCH", path, { ...options, body }),
    delete: <TData>(path: string, options?: ApiRequestOptions<TData>) =>
      request<TData>("DELETE", path, options)
  };
}

export const apiClient = createApiClient({ baseUrl: getApiBaseUrl });
