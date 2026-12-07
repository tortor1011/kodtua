import { AutomationRunStatus, Prisma, type PrismaClient } from "@concert/database";
import type { MockAutomationExecutionResult, AutomationStatus as SharedAutomationStatus } from "@concert/shared";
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
    claimRun(runId: string, taskId: string, staleBefore: Date, now: Date): Promise<number | null>;
    transitionTask(taskId: string, currentState: SharedAutomationStatus, targetState: SharedAutomationStatus): Promise<boolean>;
    markRunSucceeded(runId: string, taskId: string, claimVersion: number, result: MockAutomationExecutionResult, finishedAt: Date): Promise<boolean>;
    requeueRun(runId: string, taskId: string, claimVersion: number): Promise<boolean>;
    markRunFailed(runId: string, taskId: string, claimVersion: number, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
    markRunCancelled(runId: string, taskId: string, claimVersion: number, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
}
export declare class AutomationRunWorkerRepository implements AutomationRunWorkerRepositoryPort {
    private readonly prisma?;
    constructor(prisma?: PrismaClient | undefined);
    private get client();
    findRun(runId: string): Promise<AutomationRunSnapshot | null>;
    findTask(taskId: string): Promise<AutomationTaskSnapshot | null>;
    claimRun(runId: string, taskId: string, staleBefore: Date, now: Date): Promise<number | null>;
    transitionTask(taskId: string, currentState: SharedAutomationStatus, targetState: SharedAutomationStatus): Promise<boolean>;
    markRunSucceeded(runId: string, taskId: string, claimVersion: number, result: MockAutomationExecutionResult, finishedAt: Date): Promise<boolean>;
    requeueRun(runId: string, taskId: string, claimVersion: number): Promise<boolean>;
    markRunFailed(runId: string, taskId: string, claimVersion: number, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
    markRunCancelled(runId: string, taskId: string, claimVersion: number, errorCode: string, errorMessage: string, finishedAt: Date): Promise<boolean>;
}
export declare function isTerminalRunStatus(status: AutomationRunStatus): boolean;
