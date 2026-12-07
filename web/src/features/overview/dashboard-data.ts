import {
  automationStatusSchema,
  terminalTaskStates,
  type AutomationTaskResponse,
  type AutomationStatus,
  type ConcertResponse,
  type NotificationResponse
} from "@concert/shared";
import { listAutomationTasks } from "../automation-tasks/api";
import { listConcerts } from "../concerts/api";
import { listNotifications } from "../notifications/api";

export const dashboardQueryKeys = {
  concerts: ["dashboard", "concerts"] as const,
  tasks: ["dashboard", "active-tasks"] as const,
  notifications: ["dashboard", "notifications"] as const
};

export const activeAutomationTaskStatuses: readonly AutomationStatus[] =
  automationStatusSchema.options.filter(
    (status) => !terminalTaskStates.includes(status)
  );

export const DASHBOARD_REFRESH_INTERVAL_MS = 60_000;

export interface ConcertDashboardData {
  total: number;
  upcoming: ConcertResponse[];
}

export interface TaskDashboardData {
  total: number;
  tasks: AutomationTaskResponse[];
}

export interface NotificationDashboardData {
  notifications: NotificationResponse[];
}

export interface DashboardMetrics {
  totalConcerts: number | null;
  activeTasks: number | null;
  successfulRuns: null;
  failedRuns: null;
}

export type DashboardQueryResult<TData> =
  | { status: "success"; data: TData }
  | { status: "error"; error: unknown };

export type DashboardWidgetState<TData> =
  | { status: "loading" }
  | DashboardQueryResult<TData>;

export interface DashboardData {
  concerts: DashboardQueryResult<ConcertDashboardData>;
  tasks: DashboardQueryResult<TaskDashboardData>;
  notifications: DashboardQueryResult<NotificationDashboardData>;
}

function requireListResponse<TData>(
  response:
    | {
        data: TData;
        meta: { total: number } | null;
      }
    | undefined,
  section: string
): { data: TData; total: number } {
  if (!response?.meta) {
    throw new Error(`The ${section} response did not include pagination totals.`);
  }
  return { data: response.data, total: response.meta.total };
}

export function isActiveAutomationTaskStatus(
  status: AutomationStatus
): boolean {
  return !terminalTaskStates.includes(status);
}

export function calculateDashboardMetrics(
  totalConcerts: number | null,
  activeTaskTotals: readonly number[] | null
): DashboardMetrics {
  return {
    totalConcerts,
    activeTasks:
      activeTaskTotals?.reduce((total, count) => total + count, 0) ?? null,
    successfulRuns: null,
    failedRuns: null
  };
}

function toQueryResult<TData>(
  result: PromiseSettledResult<TData>
): DashboardQueryResult<TData> {
  return result.status === "fulfilled"
    ? { status: "success", data: result.value }
    : { status: "error", error: result.reason };
}

async function fetchConcertDashboardData(
  signal?: AbortSignal
): Promise<ConcertDashboardData> {
  const response = requireListResponse(
    await listConcerts(
      { page: 1, limit: 100, sortBy: "eventDate", sortOrder: "asc" },
      signal
    ),
    "concert"
  );
  const now = Date.now();
  const upcoming = response.data
    .filter((concert) => {
      if (
        concert.eventDate === null ||
        concert.status === "CANCELLED" ||
        concert.status === "COMPLETED"
      ) {
        return false;
      }
      const eventTime = Date.parse(concert.eventDate);
      return Number.isFinite(eventTime) && eventTime >= now;
    })
    .sort(
      (left, right) =>
        Date.parse(left.eventDate ?? "") - Date.parse(right.eventDate ?? "")
    )
    .slice(0, 5);

  return { total: response.total, upcoming };
}

async function fetchTaskDashboardData(
  signal?: AbortSignal
): Promise<TaskDashboardData> {
  const pages = await Promise.all(
    activeAutomationTaskStatuses.map(async (status) => {
      const response = requireListResponse(
        await listAutomationTasks(
          {
            page: 1,
            limit: 5,
            status,
            sortBy: "updatedAt",
            sortOrder: "desc"
          },
          signal
        ),
        "automation task"
      );
      return response;
    })
  );
  const total = pages.reduce((count, page) => count + page.total, 0);
  const tasks = pages
    .flatMap((page) => page.data)
    .filter((task) => isActiveAutomationTaskStatus(task.status))
    .sort(
      (left, right) =>
        Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
    )
    .slice(0, 5);

  return { total, tasks };
}

async function fetchNotificationDashboardData(
  signal?: AbortSignal
): Promise<NotificationDashboardData> {
  const response = requireListResponse(
    await listNotifications(
      { page: 1, limit: 8, sortBy: "createdAt", sortOrder: "desc" },
      signal
    ),
    "notification"
  );
  return { notifications: response.data };
}

export async function fetchDashboardData(
  signal?: AbortSignal
): Promise<DashboardData> {
  const [concerts, tasks, notifications] = await Promise.allSettled([
    fetchConcertDashboardData(signal),
    fetchTaskDashboardData(signal),
    fetchNotificationDashboardData(signal)
  ]);
  return {
    concerts: toQueryResult(concerts),
    tasks: toQueryResult(tasks),
    notifications: toQueryResult(notifications)
  };
}
