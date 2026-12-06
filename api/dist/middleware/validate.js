import { ApiError } from "../lib/errors.js";
export function validateRequest(schemas) {
    return (req, res, next) => {
        const issues = [];
        const validated = {
            body: req.body,
            query: req.query,
            params: req.params
        };
        const targets = [
            { location: "body", schema: schemas.body, input: req.body },
            { location: "query", schema: schemas.query, input: req.query },
            { location: "params", schema: schemas.params, input: req.params }
        ];
        for (const target of targets) {
            if (!target.schema) {
                continue;
            }
            const result = target.schema.safeParse(target.input);
            if (!result.success) {
                for (const issue of result.error.issues) {
                    issues.push({
                        location: target.location,
                        path: issue.path.join(".") || target.location,
                        message: issue.message
                    });
                }
            }
            else {
                validated[target.location] = result.data;
            }
        }
        if (issues.length > 0) {
            next(ApiError.validation("Validation failed", issues));
            return;
        }
        res.locals.validated = validated;
        next();
    };
}
export function getValidated(res) {
    if (!res.locals.validated) {
        throw ApiError.internal("Validated request data is not available");
    }
    return res.locals.validated;
}
//# sourceMappingURL=validate.js.map