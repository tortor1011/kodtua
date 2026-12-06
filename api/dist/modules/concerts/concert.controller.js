import { sendCreated, sendSuccess } from "../../lib/response.js";
import { getValidated } from "../../middleware/validate.js";
import { ConcertService } from "./concert.service.js";
export function createConcertController(service = new ConcertService()) {
    return {
        list: async (_request, response) => {
            const { query } = getValidated(response);
            const result = await service.list(query);
            sendSuccess(response, {
                data: result.concerts,
                message: "Concerts retrieved successfully",
                meta: result.meta
            });
        },
        get: async (_request, response) => {
            const { params } = getValidated(response);
            const concert = await service.get(params.id);
            sendSuccess(response, {
                data: concert,
                message: "Concert retrieved successfully"
            });
        },
        create: async (_request, response) => {
            const { body } = getValidated(response);
            const concert = await service.create(body);
            sendCreated(response, {
                data: concert,
                message: "Concert created successfully"
            });
        },
        update: async (_request, response) => {
            const { body, params } = getValidated(response);
            const concert = await service.update(params.id, body);
            sendSuccess(response, {
                data: concert,
                message: "Concert updated successfully"
            });
        },
        delete: async (_request, response) => {
            const { params } = getValidated(response);
            await service.delete(params.id);
            sendSuccess(response, {
                data: null,
                message: "Concert deleted successfully"
            });
        }
    };
}
//# sourceMappingURL=concert.controller.js.map