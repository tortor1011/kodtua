import { AutomationStatus } from "@concert/database";
import type { PaginationMeta } from "../../types/api.js";
import type { CreateAutomationTaskInput, ListAutomationTasksQuery, UpdateAutomationTaskInput } from "./automation-task.schema.js";
import { type AutomationTaskRepositoryPort, type AutomationTaskDetails } from "./automation-task.repository.js";
export interface ListedAutomationTasks {
    tasks: AutomationTaskDetails[];
    meta: PaginationMeta;
}
export declare class AutomationTaskService {
    private readonly repository;
    constructor(repository?: AutomationTaskRepositoryPort);
    list(query: ListAutomationTasksQuery): Promise<ListedAutomationTasks>;
    get(id: string): Promise<AutomationTaskDetails>;
    create(data: CreateAutomationTaskInput): Promise<AutomationTaskDetails>;
    update(id: string, data: UpdateAutomationTaskInput): Promise<AutomationTaskDetails>;
    transition(id: string, requestedTargetState: AutomationStatus): Promise<AutomationTaskDetails>;
    delete(id: string): Promise<void>;
}
