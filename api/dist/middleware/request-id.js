import { randomUUID } from "node:crypto";
const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
export function requestIdMiddleware(req, res, next) {
    const incoming = req.header("x-request-id");
    const requestId = incoming && SAFE_REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
    res.locals.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    next();
}
//# sourceMappingURL=request-id.js.map