import {
  AutomationRunStatus,
  getPrismaClient,
  Prisma,
  type PrismaClient
} from "@concert/database";
import type {
  MockAutomationExecutionResult,
  AutomationStatus as SharedAutomationStatus
} from "@concert/shared";

export interface AutomationRunSnapshot {
  id: string;
  taskId: string;
  queueJobId: string | null;
  status: AutomationRunStatus;
  claimVersion: number;
  updatedAt: Date;
}

export interface AutomationTaskSnapshot {
  id: string;
  status: SharedAutomationStatus;
  config: Prisma.JsonValue | null;
  name: string;
  concertId: string;
  concertName: string;
}

export interface AutomationRunWorkerRepositoryPort {
  findRun(runId: string): Promise<AutomationRunSnapshot | null>;
  findTask(taskId: string): Promise<AutomationTaskSnapshot | null>;
  claimRun(
    runId: string,
    taskId: string,
    staleBefore: Date,
    now: Date
  ): Promise<number | null>;
  transitionTask(
    taskId: string,
    currentState: SharedAutomationStatus,
    targetState: SharedAutomationStatus
  ): Promise<boolean>;
  markRunSucceeded(
    runId: string,
    taskId: string,
    claimVersion: number,
    result: MockAutomationExecutionResult,
    finishedAt: Date
  ): Promise<boolean>;
  requeueRun(
    runId: string,
    taskId: string,
    claimVersion: number
  ): Promise<boolean>;
  markRunFailed(
    runId: string,
    taskId: string,
    claimVersion: number,
    errorCode: string,
    errorMessage: string,
    finishedAt: Date
  ): Promise<boolean>;
  markRunCancelled(
    runId: string,
    taskId: string,
    claimVersion: number,
    errorCode: string,
    errorMessage: string,
    finishedAt: Date
  ): Promise<boolean>;
}

const terminalRunStates: readonly AutomationRunStatus[] = [
  AutomationRunStatus.SUCCEEDED,
  AutomationRunStatus.FAILED,
  AutomationRunStatus.CANCELLED
];

export class AutomationRunWorkerRepository
  implements AutomationRunWorkerRepositoryPort
{
  constructor(private readonly prisma?: PrismaClient) {}

  private get client(): PrismaClient {
    return this.prisma ?? getPrismaClient();
  }

  async findRun(runId: string): Promise<AutomationRunSnapshot | null> {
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

  async findTask(taskId: string): Promise<AutomationTaskSnapshot | null> {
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

  async claimRun(
    runId: string,
    taskId: string,
    staleBefore: Date,
    now: Date
  ): Promise<number | null> {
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

  async transitionTask(
    taskId: string,
    currentState: SharedAutomationStatus,
    targetState: SharedAutomationStatus
  ): Promise<boolean> {
    const result = await this.client.automationTask.updateMany({
      where: { id: taskId, status: currentState },
      data: { status: targetState }
    });
    return result.count === 1;
  }

  async markRunSucceeded(
    runId: string,
    taskId: string,
    claimVersion: number,
    result: MockAutomationExecutionResult,
    finishedAt: Date
  ): Promise<boolean> {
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

  async requeueRun(
    runId: string,
    taskId: string,
    claimVersion: number
  ): Promise<boolean> {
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

  async markRunFailed(
    runId: string,
    taskId: string,
    claimVersion: number,
    errorCode: string,
    errorMessage: string,
    finishedAt: Date
  ): Promise<boolean> {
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

  async markRunCancelled(
    runId: string,
    taskId: string,
    claimVersion: number,
    errorCode: string,
    errorMessage: string,
    finishedAt: Date
  ): Promise<boolean> {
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

export function isTerminalRunStatus(status: AutomationRunStatus): boolean {
  return terminalRunStates.includes(status);
}
