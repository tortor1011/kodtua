import { Router } from "express";
import type { AutomationTaskRepositoryPort } from "../automation-tasks/automation-task.repository.js";
import type { AutomationRunRepositoryPort } from "./automation-run.repository.js";
import { type AutomationExecutionEnqueuer } from "./automation-run.service.js";
export declare function createAutomationRunRouter(options?: {
    taskRepository?: AutomationTaskRepositoryPort;
    runRepository?: AutomationRunRepositoryPort;
    enqueuer?: AutomationExecutionEnqueuer;
}): Router;
