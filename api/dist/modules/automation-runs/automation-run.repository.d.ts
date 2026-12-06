import { Prisma, type PrismaClient } from "@concert/database";
import type { ListAutomationRunsQuery } from "./automation-run.schema.js";
declare const automationRunDetailsInclude: {
    task: {
        select: {
            id: true;
        };
    };
};
export type AutomationRunDetails = Prisma.AutomationRunGetPayload<{
    include: typeof automationRunDetailsInclude;
}>;
export interface AutomationRunListResult {
    runs: AutomationRunDetails[];
    total: number;
}
export type CreateQueuedRunResult = {
    kind: "created";
    run: AutomationRunDetails;
} | {
    kind: "task_not_found";
} | {
    kind: "task_not_eligible";
} | {
    kind: "already_active";
} | {
    kind: "concurrent_conflict";
};
export interface AutomationRunRepositoryPort {
    createQueued(taskId: string, runId: string): Promise<CreateQueuedRunResult>;
    setQueueJobId(runId: string, queueJobId: string): Promise<boolean>;
    markQueueEnqueueFailed(runId: string): Promise<boolean>;
    list(taskId: string, query: ListAutomationRunsQuery): Promise<AutomationRunListResult>;
    findById(runId: string): Promise<AutomationRunDetails | null>;
}
export declare class AutomationRunRepository implements AutomationRunRepositoryPort {
    private readonly prisma?;
    constructor(prisma?: PrismaClient | undefined);
    private get client();
    createQueued(taskId: string, runId: string): Promise<CreateQueuedRunResult>;
    setQueueJobId(runId: string, queueJobId: string): Promise<boolean>;
    markQueueEnqueueFailed(runId: string): Promise<boolean>;
    list(taskId: string, query: ListAutomationRunsQuery): Promise<AutomationRunListResult>;
    findById(runId: string): Promise<AutomationRunDetails | null>;
}
export {};
