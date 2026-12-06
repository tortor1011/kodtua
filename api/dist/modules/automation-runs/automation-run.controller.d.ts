import type { RequestHandler } from "express";
import { AutomationRunService } from "./automation-run.service.js";
export declare function createAutomationRunController(service?: AutomationRunService): {
    create: RequestHandler;
    list: RequestHandler;
    get: RequestHandler;
};
