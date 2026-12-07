import { createElement, isValidElement, type MouseEvent, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  automationStatusSchema,
  terminalTaskStates,
  type ApiSuccessResponse,
  type AutomationTaskResponse,
  type ConcertResponse,
  type NotificationResponse
} from "@concert/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listAutomationTasks } from "../automation-tasks/api";
import { listConcerts } from "../concerts/api";
import { listNotifications } from "../notifications/api";
import {
  calculateDashboardMetrics,
  fetchDashboardData,
  isActiveAutomationTaskStatus
} from "./dashboard-data";
import {
  ActiveTasksWidget,
  NotificationsWidget,
  RecentRunsWidget,
  RefreshControl,
  UpcomingConcertsWidget
} from "./dashboard-widgets";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => createElement("a", { href, ...props }, children)
}));
vi.mock("../automation-tasks/api", () => ({
  listAutomationTasks: vi.fn()
}));
vi.mock("../concerts/api", () => ({
  listConcerts: vi.fn()
}));
vi.mock("../notifications/api", () => ({
  listNotifications: vi.fn()
}));

const now = new Date();
const validConcert: ConcertResponse = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Evening Lights",
  artist: "The Example Band",
  venue: "River Hall",
  description: null,
  imageUrl: null,
  officialUrl: "https://example.com/concert",
  saleStartsAt: null,
  eventDate: new Date(now.getTime() + 86_400_000).toISOString(),
  status: "UPCOMING",
  createdAt: now.toISOString(),
  updatedAt: now.toISOString()
};

const validTask: AutomationTaskResponse = {
  id: "00000000-0000-4000-8000-000000000002",
  concertId: validConcert.id,
  ticketCategoryId: null,
  name: "Monitor floor tickets",
  status: "MONITORING",
  scheduledAt: null,
  config: null,
  lastRunAt: null,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  concert: {
    id: validConcert.id,
    name: validConcert.name,
    artist: validConcert.artist,
    venue: validConcert.venue,
    eventDate: validConcert.eventDate,
    saleStartsAt: null,
    status: "UPCOMING"
  },
  ticketCategory: null
};

const validNotification = (
  id: string,
  isRead: boolean
): NotificationResponse => ({
  id,
  concertId: null,
  taskId: null,
  runId: null,
  title: isRead ? "Task finished" : "Action needed",
  message: isRead ? "The task has finished." : "Please review the task.",
  type: isRead ? "SUCCESS" : "USER_ACTION_REQUIRED",
  isRead,
  readAt: isRead ? now.toISOString() : null,
  deduplicationKey: null,
  metadata: null,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString()
});

function listResponse<TData>(
  data: TData,
  total: number,
  limit = 100
): ApiSuccessResponse<TData> {
  return {
    success: true,
    message: "OK",
    data,
    meta: { page: 1, limit, total, totalPages: Math.ceil(total / limit) }
  };
}

function markup(element: ReactNode): string {
  return renderToStaticMarkup(createElement("div", null, element));
}

const retry = () => undefined;

describe("dashboard data and widgets", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("calculates global concert and active-task totals from API totals", () => {
    expect(calculateDashboardMetrics(24, [3, 5, 2])).toEqual({
      totalConcerts: 24,
      activeTasks: 10,
      successfulRuns: null,
      failedRuns: null
    });
  });

  it("classifies every non-terminal task state as active", () => {
    for (const status of automationStatusSchema.options) {
      expect(isActiveAutomationTaskStatus(status)).toBe(
        !terminalTaskStates.includes(status)
      );
    }
  });

  it("renders the recent-runs limitation rather than presenting a task subset as global", () => {
    const html = markup(createElement(RecentRunsWidget));
    expect(html).toContain("Recent Automation Runs");
    expect(html).toContain("Runs can only be listed for a specific task.");
    expect(html).toContain("paginated global runs endpoint");
  });

  it("renders upcoming concert details from the API contract", () => {
    const html = markup(
      createElement(UpcomingConcertsWidget, {
        state: {
          status: "success",
          data: { total: 1, upcoming: [validConcert] }
        },
        onRetry: retry
      })
    );
    expect(html).toContain("Evening Lights");
    expect(html).toContain("The Example Band");
    expect(html).toContain("River Hall");
    expect(html).toContain(">Upcoming</span>");
    expect(html).toContain(validConcert.eventDate ?? "");
  });

  it("preserves notification read and unread indicators", () => {
    const html = markup(
      createElement(NotificationsWidget, {
        state: {
          status: "success",
          data: {
            notifications: [
              validNotification(
                "00000000-0000-4000-8000-000000000003",
                false
              ),
              validNotification(
                "00000000-0000-4000-8000-000000000004",
                true
              )
            ]
          }
        },
        onRetry: retry
      })
    );
    expect(html).toContain('aria-label="Unread"');
    expect(html).toContain('aria-label="Read"');
    expect(html).toContain("Please review the task.");
  });

  it("shows meaningful empty states for concerts, tasks, and notifications", () => {
    const concertHtml = markup(
      createElement(UpcomingConcertsWidget, {
        state: { status: "success", data: { total: 0, upcoming: [] } },
        onRetry: retry
      })
    );
    const taskHtml = markup(
      createElement(ActiveTasksWidget, {
        state: { status: "success", data: { total: 0, tasks: [] } },
        onRetry: retry
      })
    );
    const notificationHtml = markup(
      createElement(NotificationsWidget, {
        state: {
          status: "success",
          data: { notifications: [] }
        },
        onRetry: retry
      })
    );
    expect(concertHtml).toContain("No upcoming concerts found");
    expect(taskHtml).toContain("No active tasks");
    expect(notificationHtml).toContain("caught up");
  });

  it("shows a retryable inline error state for a failed widget", () => {
    const html = markup(
      createElement(NotificationsWidget, {
        state: { status: "error", error: new Error("backend unavailable") },
        onRetry: retry
      })
    );
    expect(html).toContain("load this information");
    expect(html).toContain("Try again");
  });

  it("keeps successful dashboard sections available when another section fails", async () => {
    vi.mocked(listConcerts).mockRejectedValue(new Error("concert service down"));
    vi.mocked(listAutomationTasks).mockImplementation(async (query = {}) => {
      const monitoring = query.status === "MONITORING";
      return listResponse(
        monitoring ? [validTask] : [],
        monitoring ? 8 : 0,
        query.limit ?? 10
      );
    });
    vi.mocked(listNotifications).mockResolvedValue(
      listResponse(
        [
          validNotification(
            "00000000-0000-4000-8000-000000000005",
            false
          )
        ],
        1,
        8
      )
    );

    const result = await fetchDashboardData();

    expect(result.concerts.status).toBe("error");
    expect(result.tasks).toMatchObject({
      status: "success",
      data: { total: 8, tasks: [validTask] }
    });
    expect(result.notifications).toMatchObject({
      status: "success",
      data: { notifications: [expect.objectContaining({ isRead: false })] }
    });
  });

  it("wires the refresh control to the manual refresh callback", () => {
    const onRefresh = vi.fn();
    const control = RefreshControl({
      onRefresh,
      isRefreshing: false,
      lastUpdated: null
    });
    if (!isValidElement<{ children: ReactNode[] }>(control)) {
      throw new Error("Expected the refresh control element.");
    }
    const button = control.props.children[1];
    if (
      !isValidElement<{
        onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
      }>(button)
    ) {
      throw new Error("Expected a refresh button.");
    }
    button.props.onClick?.({} as MouseEvent<HTMLButtonElement>);
    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
