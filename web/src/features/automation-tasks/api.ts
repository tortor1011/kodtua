import {
  automationTaskListDataSchema,
  automationTaskResponseSchema,
  type AutomationTaskListQuery
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function listAutomationTasks(query: AutomationTaskListQuery = {}) {
  return apiClient.get("/api/automation-tasks", {
    query,
    dataSchema: automationTaskListDataSchema
  });
}

export function getAutomationTask(id: string) {
  return apiClient.get(`/api/automation-tasks/${encodeURIComponent(id)}`, {
    dataSchema: automationTaskResponseSchema
  });
}
