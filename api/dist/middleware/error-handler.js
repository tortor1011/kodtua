import { Prisma } from "@concert/database";
import { ZodError } from "zod";
import { ApiError, sanitizeErrorMessage } from "../lib/errors.js";
import { sendError } from "../lib/response.js";
function normalizePrismaKnownError(error) {
    switch (error.code) {
        case "P2002":
            return {
                statusCode: 409,
                code: "CONFLICT",
                message: "Resource already exists",
                diagnosticMessage: `Prisma ${error.code}: ${sanitizeErrorMessage(error.message)}`
            };
        case "P2025":
            return {
                statusCode: 404,
                code: "RESOURCE_NOT_FOUND",
                message: "Requested resource was not found",
                diagnosticMessage: `Prisma ${error.code}: ${sanitizeErrorMessage(error.message)}`
            };
        case "P2003":
            return {
                statusCode: 409,
                code: "CONFLICT",
                message: "Related resource constraint failed",
                diagnosticMessage: `Prisma ${error.code}: ${sanitizeErrorMessage(error.message)}`
            };
        case "P2034":
            return {
                statusCode: 409,
                code: "CONFLICT",
                message: "Concurrent update conflict",
                diagnosticMessage: `Prisma ${error.code}: ${sanitizeErrorMessage(error.message)}`
            };
        default:
            return {
                statusCode: 500,
                code: "INTERNAL_SERVER_ERROR",
                message: "Internal server error",
                diagnosticMessage: `Prisma ${error.code}: ${sanitizeErrorMessage(error.message)}`
            };
    }
}
function normalizeError(error) {
    if (error instanceof ApiError) {
        return {
            statusCode: error.statusCode,
            code: error.code,
            message: error.message,
            details: error.details,
            diagnosticMessage: sanitizeErrorMessage(error.message)
        };
    }
    if (error instanceof ZodError) {
        return {
            statusCode: 400,
            code: "VALIDATION_ERROR",
            message: "Validation failed",
            details: error.issues.map((issue) => ({
                path: issue.path.join(".") || "input",
                message: issue.message
            })),
            diagnosticMessage: `ZodError: ${error.issues.length} validation issue(s)`
        };
    }
    if (error instanceof SyntaxError && "body" in error) {
        return {
            statusCode: 400,
            code: "VALIDATION_ERROR",
            message: "Invalid JSON request body",
            diagnosticMessage: "Malformed JSON payload"
        };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        return normalizePrismaKnownError(error);
    }
    if (error instanceof Prisma.PrismaClientValidationError) {
        return {
            statusCode: 400,
            code: "VALIDATION_ERROR",
            message: "Invalid database query parameters",
            diagnosticMessage: `PrismaValidationError: ${sanitizeErrorMessage(error.message)}`
        };
    }
    const rawMessage = error instanceof Error ? error.message : "Unknown internal error";
    return {
        statusCode: 500,
        code: "INTERNAL_SERVER_ERROR",
        message: "Internal server error",
        diagnosticMessage: sanitizeErrorMessage(rawMessage)
    };
}
export function notFoundHandler(req, _res, next) {
    const path = req.originalUrl.split("?")[0] ?? req.path;
    next(ApiError.notFound(`Route ${req.method} ${path} not found`));
}
export function globalErrorHandler(error, req, res, _next) {
    const normalized = normalizeError(error);
    const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : "unknown";
    const path = req.originalUrl.split("?")[0] ?? req.path;
    console.error(JSON.stringify({
        level: normalized.statusCode >= 500 ? "error" : "warn",
        type: "api_error",
        requestId,
        method: req.method,
        path,
        statusCode: normalized.statusCode,
        code: normalized.code,
        diagnostic: normalized.diagnosticMessage
    }));
    if (res.headersSent) {
        return;
    }
    sendError(res, {
        statusCode: normalized.statusCode,
        code: normalized.code,
        message: normalized.message,
        details: normalized.details
    });
}
//# sourceMappingURL=error-handler.js.map