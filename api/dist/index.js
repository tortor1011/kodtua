import { getEnv } from "@concert/config";
import { disconnectDatabase } from "@concert/database";
import { closeConcertMonitorQueue, disconnectRedis } from "@concert/queue";
import { createApp } from "./app.js";
const env = getEnv();
const app = createApp({ corsOrigin: env.CORS_ORIGIN });
const server = app.listen(env.PORT, () => {
    console.log(`[api] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
let shuttingDown = false;
async function shutdown(signal) {
    if (shuttingDown) {
        return;
    }
    shuttingDown = true;
    console.log(`[api] received ${signal}, shutting down gracefully`);
    await new Promise((resolve) => {
        server.close((error) => {
            if (error) {
                console.error("[api] error closing HTTP server", error);
            }
            resolve();
        });
    });
    await Promise.allSettled([
        closeConcertMonitorQueue(),
        disconnectRedis(),
        disconnectDatabase()
    ]);
    console.log("[api] shutdown complete");
    process.exit(0);
}
process.on("SIGINT", () => {
    void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
});
//# sourceMappingURL=index.js.map