import { AutomationRunStatus, getPrismaClient } from "@concert/database";
const terminalRunStates = [
    AutomationRunStatus.SUCCEEDED,
    AutomationRunStatus.FAILED,
    AutomationRunStatus.CANCELLED
];
export class AutomationRunWorkerRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    get client() {
        return this.prisma ?? getPrismaClient();
    }
    async findRun(runId) {
        const run = await this.client.automationRun.findUnique({
            where: { id: runId },
            select: {
                id: true,
                taskId: true,
                queueJobId: true,
                status: true,
                claimVersion: true,
                updatedAt: true
            }
        });
        return run;
    }
    async findTask(taskId) {
        const task = await this.client.automationTask.findUnique({
            where: { id: taskId },
            select: {
                id: true,
                status: true,
                config: true,
                name: true,
                concertId: true,
                concert: { select: { name: true } }
            }
        });
        return task
            ? {
                id: task.id,
                status: task.status,
                config: task.config,
                name: task.name,
                concertId: task.concertId,
                concertName: task.concert.name
            }
            : null;
    }
    async claimRun(runId, taskId, staleBefore, now) {
        const result = await this.client.automationRun.updateMany({
            where: {
                id: runId,
                taskId,
                OR: [
                    { status: AutomationRunStatus.QUEUED },
                    {
                        status: AutomationRunStatus.PROCESSING,
                        updatedAt: { lt: staleBefore }
                    }
                ]
            },
            data: {
                status: AutomationRunStatus.PROCESSING,
                claimVersion: { increment: 1 },
                startedAt: now,
                finishedAt: null,
                errorCode: null,
                errorMessage: null
            }
        });
        if (result.count !== 1) {
            return null;
        }
        const claimed = await this.client.automationRun.findUnique({
            where: { id: runId },
            select: { claimVersion: true }
        });
        return claimed?.claimVersion ?? null;
    }
    async transitionTask(taskId, currentState, targetState) {
        const result = await this.client.automationTask.updateMany({
            where: { id: taskId, status: currentState },
            data: { status: targetState }
        });
        return result.count === 1;
    }
    async markRunSucceeded(runId, taskId, claimVersion, result, finishedAt) {
        const updated = await this.client.automationRun.updateMany({
            where: {
                id: runId,
                taskId,
                claimVersion,
                status: AutomationRunStatus.PROCESSING
            },
            data: {
                status: AutomationRunStatus.SUCCEEDED,
                result,
                finishedAt
            }
        });
        return updated.count === 1;
    }
    async requeueRun(runId, taskId, claimVersion) {
        const updated = await this.client.automationRun.updateMany({
            where: {
                id: runId,
                taskId,
                claimVersion,
                status: AutomationRunStatus.PROCESSING
            },
            data: {
                status: AutomationRunStatus.QUEUED,
                startedAt: null,
                finishedAt: null,
                errorCode: null,
                errorMessage: null
            }
        });
        return updated.count === 1;
    }
    async markRunFailed(runId, taskId, claimVersion, errorCode, errorMessage, finishedAt) {
        const updated = await this.client.automationRun.updateMany({
            where: {
                id: runId,
                taskId,
                claimVersion,
                status: { in: [AutomationRunStatus.QUEUED, AutomationRunStatus.PROCESSING] }
            },
            data: {
                status: AutomationRunStatus.FAILED,
                errorCode,
                errorMessage,
                finishedAt
            }
        });
        return updated.count === 1;
    }
    async markRunCancelled(runId, taskId, claimVersion, errorCode, errorMessage, finishedAt) {
        const updated = await this.client.automationRun.updateMany({
            where: {
                id: runId,
                taskId,
                claimVersion,
                status: { in: [AutomationRunStatus.QUEUED, AutomationRunStatus.PROCESSING] }
            },
            data: {
                status: AutomationRunStatus.CANCELLED,
                errorCode,
                errorMessage,
                finishedAt
            }
        });
        return updated.count === 1;
    }
}
export function isTerminalRunStatus(status) {
    return terminalRunStates.includes(status);
}
//# sourceMappingURL=automation-run.repository.js.map