import { type AutomationExecutionJobPayload } from "@concert/shared";
import type { PaginationMeta } from "../../types/api.js";
import type { AutomationTaskRepositoryPort } from "../automation-tasks/automation-task.repository.js";
import { type AutomationRunDetails, type AutomationRunRepositoryPort } from "./automation-run.repository.js";
import type { ListAutomationRunsQuery } from "./automation-run.schema.js";
export interface AutomationExecutionEnqueuer {
    enqueue(payload: AutomationExecutionJobPayload): Promise<{
        id?: string;
    }>;
}
export interface ListedAutomationRuns {
    runs: AutomationRunDetails[];
    meta: PaginationMeta;
}
export declare class AutomationRunService {
    private readonly taskRepository;
    private readonly repository;
    private readonly enqueuer;
    constructor(taskRepository?: AutomationTaskRepositoryPort, repository?: AutomationRunRepositoryPort, enqueuer?: AutomationExecutionEnqueuer);
    create(taskId: string): Promise<AutomationRunDetails>;
    list(taskId: string, query: ListAutomationRunsQuery): Promise<ListedAutomationRuns>;
    get(runId: string): Promise<AutomationRunDetails>;
    private handleEnqueueFailure;
}
