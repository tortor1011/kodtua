import { AutomationStatus } from "@concert/database";
import { buildPaginationMeta } from "../../lib/response.js";
import { ApiError } from "../../lib/errors.js";
import { canTransitionTask, terminalTaskStates } from "./automation-task.state-machine.js";
import { AutomationTaskRepository } from "./automation-task.repository.js";
export class AutomationTaskService {
    repository;
    constructor(repository = new AutomationTaskRepository()) {
        this.repository = repository;
    }
    async list(query) {
        const result = await this.repository.list(query);
        return {
            tasks: result.tasks,
            meta: buildPaginationMeta(query.page, query.limit, result.total)
        };
    }
    async get(id) {
        const task = await this.repository.findById(id);
        if (!task) {
            throw ApiError.automationTaskNotFound();
        }
        return task;
    }
    async create(data) {
        if (!(await this.repository.concertExists(data.concertId))) {
            throw ApiError.concertNotFound();
        }
        if (data.ticketCategoryId &&
            !(await this.repository.ticketCategoryBelongsToConcert(data.ticketCategoryId, data.concertId))) {
            throw ApiError.invalidTicketCategory();
        }
        const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
        const status = scheduledAt && scheduledAt.getTime() > Date.now()
            ? AutomationStatus.SCHEDULED
            : AutomationStatus.IDLE;
        return this.repository.create(data, scheduledAt, status);
    }
    async update(id, data) {
        const task = await this.get(id);
        if (terminalTaskStates.includes(task.status)) {
            throw ApiError.taskNotMutable();
        }
        if (data.scheduledAt !== undefined &&
            task.status !== AutomationStatus.IDLE &&
            task.status !== AutomationStatus.SCHEDULED) {
            throw ApiError.scheduledAtNotMutable();
        }
        if (data.ticketCategoryId &&
            !(await this.repository.ticketCategoryBelongsToConcert(data.ticketCategoryId, task.concertId))) {
            throw ApiError.invalidTicketCategory();
        }
        let scheduledAt;
        let nextStatus = task.status;
        if (data.scheduledAt !== undefined) {
            scheduledAt =
                data.scheduledAt === null ? null : new Date(data.scheduledAt);
            nextStatus =
                scheduledAt && scheduledAt.getTime() > Date.now()
                    ? AutomationStatus.SCHEDULED
                    : AutomationStatus.IDLE;
            if (!canTransitionTask(task.status, nextStatus) && task.status !== nextStatus) {
                throw ApiError.invalidTaskTransition(task.status, nextStatus);
            }
        }
        const updated = await this.repository.update(id, task.status, data, scheduledAt, nextStatus);
        if (!updated) {
            const currentTask = await this.repository.findById(id);
            if (!currentTask) {
                throw ApiError.automationTaskNotFound();
            }
            throw ApiError.conflict("Automation task changed during update", {
                currentState: currentTask.status
            });
        }
        return this.get(id);
    }
    async transition(id, requestedTargetState) {
        const task = await this.get(id);
        if (!canTransitionTask(task.status, requestedTargetState)) {
            throw ApiError.invalidTaskTransition(task.status, requestedTargetState);
        }
        const transitioned = await this.repository.transition(id, task.status, requestedTargetState);
        if (!transitioned) {
            const currentTask = await this.repository.findById(id);
            if (!currentTask) {
                throw ApiError.automationTaskNotFound();
            }
            throw ApiError.invalidTaskTransition(currentTask.status, requestedTargetState);
        }
        return this.get(id);
    }
    async delete(id) {
        const result = await this.repository.delete(id);
        if (result === "not_found") {
            throw ApiError.automationTaskNotFound();
        }
        if (result === "has_history") {
            throw ApiError.taskHasHistory();
        }
    }
}
//# sourceMappingURL=automation-task.service.js.map