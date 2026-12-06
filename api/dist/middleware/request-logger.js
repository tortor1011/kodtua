export function requestLoggerMiddleware(req, res, next) {
    const start = performance.now();
    const path = req.originalUrl.split("?")[0] ?? req.path;
    res.on("finish", () => {
        const durationMs = Math.round(performance.now() - start);
        const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : "unknown";
        console.log(JSON.stringify({
            level: "info",
            type: "http_request",
            requestId,
            method: req.method,
            path,
            statusCode: res.statusCode,
            durationMs
        }));
    });
    next();
}
//# sourceMappingURL=request-logger.js.map