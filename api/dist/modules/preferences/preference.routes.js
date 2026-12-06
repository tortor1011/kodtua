import { Router } from "express";
import { updateNotificationPreferencesSchema } from "@concert/notifications";
import { validateRequest } from "../../middleware/validate.js";
import { createPreferenceController } from "./preference.controller.js";
export function createPreferenceRouter(service) {
    const router = Router();
    const controller = createPreferenceController(service);
    router.get("/", controller.get);
    router.patch("/", validateRequest({ body: updateNotificationPreferencesSchema }), controller.update);
    return router;
}
//# sourceMappingURL=preference.routes.js.map