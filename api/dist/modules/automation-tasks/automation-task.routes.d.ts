import { Router } from "express";
import type { AutomationTaskRepositoryPort } from "./automation-task.repository.js";
export declare function createAutomationTaskRouter(repository?: AutomationTaskRepositoryPort): Router;
