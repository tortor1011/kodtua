import { Router } from "express";
import type { AutomationTaskRepositoryPort } from "./automation-task.repository.js";
import type { LifecycleNotificationPort } from "@concert/notifications";
export declare function createAutomationTaskRouter(repository?: AutomationTaskRepositoryPort, notifications?: LifecycleNotificationPort): Router;
