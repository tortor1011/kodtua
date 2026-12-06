import { AutomationRunStatus, AutomationStatus, getPrismaClient, Prisma } from "@concert/database";
const automationRunDetailsInclude = {
    task: { select: { id: true } }
};
const eligibleTaskStates = [
    AutomationStatus.IDLE,
    AutomationStatus.SCHEDULED,
    AutomationStatus.MONITORING
];
const activeRunStates = [
    AutomationRunStatus.QUEUED,
    AutomationRunStatus.PROCESSING
];
const orderByField = {
    createdAt: "createdAt",
    startedAt: "startedAt",
    finishedAt: "finishedAt"
};
export class AutomationRunRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    get client() {
        return this.prisma ?? getPrismaClient();
    }
    async createQueued(taskId, runId) {
        try {
            return await this.client.$transaction(async (transaction) => {
                const task = await transaction.automationTask.findUnique({
                    where: { id: taskId },
                    select: { status: true }
                });
                if (!task) {
                    return { kind: "task_not_found" };
                }
                if (!eligibleTaskStates.includes(task.status)) {
                    return { kind: "task_not_eligible" };
                }
                const activeRun = await transaction.automationRun.findFirst({
                    where: { taskId, status: { in: [...activeRunStates] } },
                    select: { id: true }
                });
                if (activeRun) {
                    return { kind: "already_active" };
                }
                const run = await transaction.automationRun.create({
                    data: {
                        id: runId,
                        taskId,
                        status: AutomationRunStatus.QUEUED
                    },
                    include: automationRunDetailsInclude
                });
                return { kind: "created", run };
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        }
        catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2034") {
                const activeRun = await this.client.automationRun.findFirst({
                    where: { taskId, status: { in: [...activeRunStates] } },
                    select: { id: true }
                });
                if (activeRun) {
                    return { kind: "already_active" };
                }
                const task = await this.client.automationTask.findUnique({
                    where: { id: taskId },
                    select: { status: true }
                });
                if (!task) {
                    return { kind: "task_not_found" };
                }
                if (!eligibleTaskStates.includes(task.status)) {
                    return { kind: "task_not_eligible" };
                }
                return { kind: "concurrent_conflict" };
            }
            throw error;
        }
    }
    async setQueueJobId(runId, queueJobId) {
        const updated = await this.client.automationRun.updateMany({
            where: { id: runId },
            data: { queueJobId }
        });
        return updated.count === 1;
    }
    async markQueueEnqueueFailed(runId) {
        const updated = await this.client.automationRun.updateMany({
            where: { id: runId, status: AutomationRunStatus.QUEUED },
            data: {
                status: AutomationRunStatus.FAILED,
                finishedAt: new Date(),
                errorCode: "QUEUE_ENQUEUE_FAILED",
                errorMessage: "Automation run could not be queued"
            }
        });
        return updated.count === 1;
    }
    async list(taskId, query) {
        const prisma = this.client;
        const where = {
            taskId,
            ...(query.status ? { status: query.status } : {})
        };
        const [runs, total] = await prisma.$transaction([
            prisma.automationRun.findMany({
                where,
                include: automationRunDetailsInclude,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: { [orderByField[query.sortBy]]: query.sortOrder }
            }),
            prisma.automationRun.count({ where })
        ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
        return { runs, total };
    }
    findById(runId) {
        return this.client.automationRun.findUnique({
            where: { id: runId },
            include: automationRunDetailsInclude
        });
    }
}
//# sourceMappingURL=automation-run.repository.js.map