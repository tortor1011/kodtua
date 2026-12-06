import type { RequestHandler } from "express";
import { AutomationTaskService } from "./automation-task.service.js";
export declare function createAutomationTaskController(service?: AutomationTaskService): {
    list: RequestHandler;
    create: RequestHandler;
    get: RequestHandler;
    update: RequestHandler;
    transition: RequestHandler;
    delete: RequestHandler;
};
