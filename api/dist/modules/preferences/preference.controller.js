import { sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
export function createPreferenceController(service) {
    return {
        get: async (_request, response) => {
            const preferences = await service.getPreferences();
            sendSuccess(response, {
                data: preferences,
                message: "Notification preferences retrieved successfully"
            });
        },
        update: async (_request, response) => {
            const { body } = getValidated(response);
            const preferences = await service.updatePreferences(body);
            sendSuccess(response, {
                data: preferences,
                message: "Notification preferences updated successfully"
            });
        }
    };
}
//# sourceMappingURL=preference.controller.js.map