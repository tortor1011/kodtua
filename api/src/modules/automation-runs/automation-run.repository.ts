import {
  AutomationRunStatus,
  AutomationStatus,
  getPrismaClient,
  Prisma,
  type PrismaClient
} from "@concert/database";
import type { ListAutomationRunsQuery } from "./automation-run.schema.js";

const automationRunDetailsInclude = {
  task: { select: { id: true } }
} satisfies Prisma.AutomationRunInclude;

export type AutomationRunDetails = Prisma.AutomationRunGetPayload<{
  include: typeof automationRunDetailsInclude;
}>;

export interface AutomationRunListResult {
  runs: AutomationRunDetails[];
  total: number;
}

export type CreateQueuedRunResult =
  | { kind: "created"; run: AutomationRunDetails }
  | { kind: "task_not_found" }
  | { kind: "task_not_eligible" }
  | { kind: "already_active" }
  | { kind: "concurrent_conflict" };

export interface AutomationRunRepositoryPort {
  createQueued(
    taskId: string,
    runId: string
  ): Promise<CreateQueuedRunResult>;
  setQueueJobId(runId: string, queueJobId: string): Promise<boolean>;
  markQueueEnqueueFailed(runId: string): Promise<boolean>;
  list(
    taskId: string,
    query: ListAutomationRunsQuery
  ): Promise<AutomationRunListResult>;
  findById(runId: string): Promise<AutomationRunDetails | null>;
}

const eligibleTaskStates: readonly AutomationStatus[] = [
  AutomationStatus.IDLE,
  AutomationStatus.SCHEDULED,
  AutomationStatus.MONITORING
];

const activeRunStates: readonly AutomationRunStatus[] = [
  AutomationRunStatus.QUEUED,
  AutomationRunStatus.PROCESSING
];

const orderByField: Record<
  ListAutomationRunsQuery["sortBy"],
  keyof Prisma.AutomationRunOrderByWithRelationInput
> = {
  createdAt: "createdAt",
  startedAt: "startedAt",
  finishedAt: "finishedAt"
};

export class AutomationRunRepository implements AutomationRunRepositoryPort {
  constructor(private readonly prisma?: PrismaClient) {}

  private get client(): PrismaClient {
    return this.prisma ?? getPrismaClient();
  }

  async createQueued(
    taskId: string,
    runId: string
  ): Promise<CreateQueuedRunResult> {
    try {
      return await this.client.$transaction(
        async (transaction) => {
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
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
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

  async setQueueJobId(runId: string, queueJobId: string): Promise<boolean> {
    const updated = await this.client.automationRun.updateMany({
      where: { id: runId },
      data: { queueJobId }
    });
    return updated.count === 1;
  }

  async markQueueEnqueueFailed(runId: string): Promise<boolean> {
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

  async list(
    taskId: string,
    query: ListAutomationRunsQuery
  ): Promise<AutomationRunListResult> {
    const prisma = this.client;
    const where: Prisma.AutomationRunWhereInput = {
      taskId,
      ...(query.status ? { status: query.status } : {})
    };
    const [runs, total] = await prisma.$transaction(
      [
        prisma.automationRun.findMany({
          where,
          include: automationRunDetailsInclude,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: { [orderByField[query.sortBy]]: query.sortOrder }
        }),
        prisma.automationRun.count({ where })
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    );
    return { runs, total };
  }

  findById(runId: string): Promise<AutomationRunDetails | null> {
    return this.client.automationRun.findUnique({
      where: { id: runId },
      include: automationRunDetailsInclude
    });
  }
}
