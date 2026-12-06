export function buildPaginationMeta(page, limit, total) {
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
export function sendSuccess(res, options) {
    const payload = {
        success: true,
        message: options.message ?? "Operation completed successfully",
        data: options.data,
        meta: options.meta ?? null
    };
    return res.status(options.statusCode ?? 200).json(payload);
}
export function sendCreated(res, options) {
    return sendSuccess(res, {
        ...options,
        statusCode: 201,
        message: options.message ?? "Resource created successfully"
    });
}
export function sendError(res, options) {
    const payload = {
        success: false,
        message: options.message,
        error: {
            code: options.code,
            ...(options.details !== undefined ? { details: options.details } : {})
        }
    };
    return res.status(options.statusCode).json(payload);
}
//# sourceMappingURL=response.js.map