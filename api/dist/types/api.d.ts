export type ApiErrorCode = "VALIDATION_ERROR" | "RESOURCE_NOT_FOUND" | "CONCERT_NOT_FOUND" | "CONCERT_HAS_HISTORY" | "TICKET_CATEGORY_NOT_FOUND" | "INVALID_SEAT_AVAILABILITY" | "CONFLICT" | "INTERNAL_SERVER_ERROR";
export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}
export interface ApiSuccessResponse<TData> {
    success: true;
    message: string;
    data: TData;
    meta: PaginationMeta | null;
}
export interface ValidationIssue {
    location: "body" | "query" | "params";
    path: string;
    message: string;
}
export interface ApiErrorDetail {
    code: ApiErrorCode;
    details?: unknown;
}
export interface ApiErrorResponse {
    success: false;
    message: string;
    error: ApiErrorDetail;
}
export interface ValidatedRequestData<TBody = unknown, TQuery = unknown, TParams = unknown> {
    body: TBody;
    query: TQuery;
    params: TParams;
}
