import { Router } from "express";
import { checkDatabaseHealth } from "@concert/database";
import { checkRedisHealth } from "@concert/queue";
import { dependencyHealthResponseSchema, healthResponseSchema } from "@concert/shared";
const SERVICE_NAME = "concert-booking-api";
async function respondWithDependencyHealth(res, dependency, checkFn) {
    try {
        const result = await checkFn();
        const payload = dependencyHealthResponseSchema.parse({
            success: result.healthy,
            service: SERVICE_NAME,
            dependency,
            status: result.healthy ? "healthy" : "unhealthy",
            latencyMs: result.latencyMs,
            timestamp: new Date().toISOString(),
            ...(result.error ? { error: result.error } : {})
        });
        res.status(result.healthy ? 200 : 503).json(payload);
    }
    catch (error) {
        const payload = dependencyHealthResponseSchema.parse({
            success: false,
            service: SERVICE_NAME,
            dependency,
            status: "unhealthy",
            latencyMs: 0,
            timestamp: new Date().toISOString(),
            error: error instanceof Error ? "Dependency health check failed" : "Unknown error"
        });
        res.status(503).json(payload);
    }
}
export function createHealthRouter(deps = {}) {
    const router = Router();
    const dbCheck = deps.checkDatabase ?? (() => checkDatabaseHealth());
    const redisCheck = deps.checkRedis ?? (() => checkRedisHealth());
    router.get("/health", (_request, response) => {
        const payload = healthResponseSchema.parse({
            success: true,
            service: SERVICE_NAME,
            status: "healthy",
            timestamp: new Date().toISOString()
        });
        response.status(200).json(payload);
    });
    router.get("/health/database", async (_request, response) => {
        await respondWithDependencyHealth(response, "postgresql", dbCheck);
    });
    router.get("/health/redis", async (_request, response) => {
        await respondWithDependencyHealth(response, "redis", redisCheck);
    });
    return router;
}
//# sourceMappingURL=health.js.map