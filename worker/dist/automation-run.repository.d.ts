import { AutomationRunStatus, Prisma, type PrismaClient } from "@concert/database";
import type { MockAutomationExecutionResult, AutomationStatus as SharedAutomationStatus } from "@concert/shared";
export interface AutomationRunSnapshot {
    id: string;
    taskId: string;
    queueJobId: string | null;
    status: AutomationRunStatus;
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
    claimRun(runId: string, taskId: string, staleBefore: Date, now: Date): Promise<boolean>;
    transitionTask(taskId: string, currentState: SharedAutomationStatus, targetState: SharedAutomationStatus): Promise<boolean>;
    markRunSucceeded(runId: string, taskId: string, result: MockAutomationExecutionResult, finishedAt: Date): Promise<boolean>;
    requeueRun(runId: string, taskId: string): Promise<boolean>;
    markRunFailed(runId: string, taskId: string, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
    markRunCancelled(runId: string, taskId: string, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
}
export declare class AutomationRunWorkerRepository implements AutomationRunWorkerRepositoryPort {
    private readonly prisma?;
    constructor(prisma?: PrismaClient | undefined);
    private get client();
    findRun(runId: string): Promise<AutomationRunSnapshot | null>;
    findTask(taskId: string): Promise<AutomationTaskSnapshot | null>;
    claimRun(runId: string, taskId: string, staleBefore: Date, now: Date): Promise<boolean>;
    transitionTask(taskId: string, currentState: SharedAutomationStatus, targetState: SharedAutomationStatus): Promise<boolean>;
    markRunSucceeded(runId: string, taskId: string, result: MockAutomationExecutionResult, finishedAt: Date): Promise<boolean>;
    requeueRun(runId: string, taskId: string): Promise<boolean>;
    markRunFailed(runId: string, taskId: string, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
    markRunCancelled(runId: string, taskId: string, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
}
export declare function isTerminalRunStatus(status: AutomationRunStatus): boolean;
