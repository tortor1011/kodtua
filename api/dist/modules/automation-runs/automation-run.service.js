import { randomUUID } from "node:crypto";
import { AutomationRunStatus, AutomationStatus } from "@concert/database";
import { mockAutomationExecutionResultSchema } from "@concert/shared";
import { ApiError, sanitizeErrorMessage } from "../../lib/errors.js";
import { buildPaginationMeta } from "../../lib/response.js";
import { AutomationTaskRepository } from "../automation-tasks/automation-task.repository.js";
import { AutomationRunRepository } from "./automation-run.repository.js";
import { enqueueAutomationExecutionJob } from "@concert/queue";
const defaultEnqueuer = {
    enqueue: enqueueAutomationExecutionJob
};
const eligibleTaskStates = [
    AutomationStatus.IDLE,
    AutomationStatus.SCHEDULED,
    AutomationStatus.MONITORING
];
function isValidTaskConfig(config) {
    return (config === null ||
        (typeof config === "object" && !Array.isArray(config)));
}
function sanitizeRun(run) {
    const parsedResult = mockAutomationExecutionResultSchema.safeParse(run.result);
    return {
        ...run,
        result: parsedResult.success ? parsedResult.data : null,
        errorMessage: run.errorMessage === null
            ? null
            : sanitizeErrorMessage(run.errorMessage)
    };
}
export class AutomationRunService {
    taskRepository;
    repository;
    enqueuer;
    constructor(taskRepository = new AutomationTaskRepository(), repository = new AutomationRunRepository(), enqueuer = defaultEnqueuer) {
        this.taskRepository = taskRepository;
        this.repository = repository;
        this.enqueuer = enqueuer;
    }
    async create(taskId) {
        const task = await this.taskRepository.findById(taskId);
        if (!task) {
            throw ApiError.automationTaskNotFound();
        }
        if (!eligibleTaskStates.includes(task.status)) {
            throw ApiError.taskRunNotEligible();
        }
        if (!isValidTaskConfig(task.config)) {
            throw ApiError.invalidAutomationConfig();
        }
        const runId = randomUUID();
        const creation = await this.repository.createQueued(taskId, runId);
        if (creation.kind === "task_not_found") {
            throw ApiError.automationTaskNotFound();
        }
        if (creation.kind === "task_not_eligible") {
            throw ApiError.taskRunNotEligible();
        }
        if (creation.kind === "already_active") {
            throw ApiError.taskRunAlreadyActive();
        }
        if (creation.kind === "concurrent_conflict") {
            throw ApiError.conflict("Task run creation conflicted with another request");
        }
        const payload = { runId, taskId };
        try {
            const job = await this.enqueuer.enqueue(payload);
            const queueJobId = job.id ?? runId;
            if (queueJobId !== creation.run.queueJobId) {
                const persisted = await this.repository.setQueueJobId(runId, queueJobId);
                if (!persisted) {
                    throw new Error("Could not persist automation queue job ID");
                }
            }
        }
        catch (error) {
            const rawMessage = error instanceof Error ? error.message : "Unknown queue error";
            console.error(`[automation-run] enqueue failed runId=${runId} error=${sanitizeErrorMessage(rawMessage)}`);
            return this.handleEnqueueFailure(runId);
        }
        const run = await this.repository.findById(runId);
        if (!run) {
            throw ApiError.automationRunNotFound();
        }
        return sanitizeRun(run);
    }
    async list(taskId, query) {
        const task = await this.taskRepository.findById(taskId);
        if (!task) {
            throw ApiError.automationTaskNotFound();
        }
        const result = await this.repository.list(taskId, query);
        return {
            runs: result.runs.map(sanitizeRun),
            meta: buildPaginationMeta(query.page, query.limit, result.total)
        };
    }
    async get(runId) {
        const run = await this.repository.findById(runId);
        if (!run) {
            throw ApiError.automationRunNotFound();
        }
        return sanitizeRun(run);
    }
    async handleEnqueueFailure(runId) {
        try {
            const markedFailed = await this.repository.markQueueEnqueueFailed(runId);
            if (!markedFailed) {
                const current = await this.repository.findById(runId);
                if (current && current.status !== AutomationRunStatus.QUEUED) {
                    return sanitizeRun(current);
                }
            }
        }
        catch (error) {
            const rawMessage = error instanceof Error ? error.message : "Unknown database error";
            console.error(`[automation-run] unable to record enqueue failure runId=${runId} error=${sanitizeErrorMessage(rawMessage)}`);
            throw ApiError.internal("Could not record automation queue failure");
        }
        throw ApiError.queueEnqueueFailed(runId);
    }
}
//# sourceMappingURL=automation-run.service.js.map