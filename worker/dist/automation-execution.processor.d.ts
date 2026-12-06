import { type AutomationExecutionJobPayload, type AutomationExecutionJobResult, type MockAutomationExecutionResult } from "@concert/shared";
import { type LifecycleNotificationPort } from "@concert/notifications";
import { type AutomationRunWorkerRepositoryPort, type AutomationTaskSnapshot } from "./automation-run.repository.js";
export interface AutomationExecutionJobInput {
    id?: string;
    name: string;
    data: unknown;
    attemptsMade: number;
    attempts: number;
}
export type MockAutomationHandler = (task: AutomationTaskSnapshot) => Promise<MockAutomationExecutionResult>;
export declare function sanitizeWorkerError(error: unknown): string;
export declare function executeMockAutomation(_task: AutomationTaskSnapshot): Promise<MockAutomationExecutionResult>;
export declare class AutomationExecutionProcessor {
    private readonly repository;
    private readonly handler;
    private readonly notifications;
    constructor(repository?: AutomationRunWorkerRepositoryPort, handler?: MockAutomationHandler, notifications?: LifecycleNotificationPort);
    process(job: AutomationExecutionJobInput): Promise<AutomationExecutionJobResult>;
    recordFinalFailure(payload: AutomationExecutionJobPayload, error: unknown): Promise<void>;
    private isValidConfiguration;
    private failRun;
    private cancelRun;
    private failTaskIfAllowed;
    private notifyRun;
    private ignored;
}
