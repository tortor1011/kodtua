import { ApiError } from "../../lib/errors.js";
import { buildPaginationMeta } from "../../lib/response.js";
export class NotificationApiService {
    service;
    constructor(service) {
        this.service = service;
    }
    async list(query) {
        const result = await this.service.list({
            page: query.page,
            limit: query.limit,
            ...(query.isRead !== undefined ? { isRead: query.isRead } : {}),
            ...(query.type !== undefined ? { type: query.type } : {}),
            sortOrder: query.sortOrder
        });
        return {
            notifications: result.notifications,
            meta: buildPaginationMeta(query.page, query.limit, result.total)
        };
    }
    async get(id) {
        const notification = await this.service.get(id);
        if (!notification) {
            throw ApiError.notificationNotFound();
        }
        return notification;
    }
    async markRead(id) {
        const notification = await this.service.markRead(id);
        if (!notification) {
            throw ApiError.notificationNotFound();
        }
        return notification;
    }
    markAllRead() {
        return this.service.markAllRead();
    }
    async delete(id) {
        if (!(await this.service.delete(id))) {
            throw ApiError.notificationNotFound();
        }
    }
    getPreferences() {
        return this.service.getPreferences();
    }
    updatePreferences(patch) {
        return this.service.updatePreferences(patch);
    }
}
//# sourceMappingURL=notification.service.js.map