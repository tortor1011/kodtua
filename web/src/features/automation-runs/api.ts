import {
  automationRunListDataSchema,
  automationRunResponseSchema,
  type AutomationRunListQuery
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function listAutomationRuns(
  taskId: string,
  query: AutomationRunListQuery = {}
) {
  return apiClient.get(
    `/api/automation-tasks/${encodeURIComponent(taskId)}/runs`,
    { query, dataSchema: automationRunListDataSchema }
  );
}

export function getAutomationRun(runId: string) {
  return apiClient.get(`/api/automation-runs/${encodeURIComponent(runId)}`, {
    dataSchema: automationRunResponseSchema
  });
}
