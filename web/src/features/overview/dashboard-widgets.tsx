import React from "react";
import Link from "next/link";
import {
  terminalTaskStates,
  type AutomationTaskResponse,
  type ConcertResponse,
  type NotificationResponse
} from "@concert/shared";
import { ErrorState, EmptyState } from "../../components/feedback/states";
import { Badge, Button, Card, Skeleton } from "../../components/ui";
import {
  activeAutomationTaskStatuses,
  dashboardQueryKeys,
  type ConcertDashboardData,
  type NotificationDashboardData,
  type TaskDashboardData
} from "./dashboard-data";

function formatExactTime(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function formatRelativeTime(value: string): string | null {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return null;

  const differenceInSeconds = Math.round((timestamp - Date.now()) / 1000);
  const units: ReadonlyArray<{
    limit: number;
    seconds: number;
    unit: Intl.RelativeTimeFormatUnit;
  }> = [
    { limit: 60, seconds: 1, unit: "second" },
    { limit: 3600, seconds: 60, unit: "minute" },
    { limit: 86400, seconds: 3600, unit: "hour" },
    { limit: 2_592_000, seconds: 86400, unit: "day" },
    { limit: 31_536_000, seconds: 2_592_000, unit: "month" },
    { limit: Number.POSITIVE_INFINITY, seconds: 31_536_000, unit: "year" }
  ];
  const absoluteDifference = Math.abs(differenceInSeconds);
  const selectedUnit = units.find(({ limit }) => absoluteDifference < limit);
  if (!selectedUnit) return null;
  const valueInUnit = Math.round(
    differenceInSeconds / selectedUnit.seconds
  );
  return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(
    valueInUnit,
    selectedUnit.unit
  );
}

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "SUCCEEDED" ||
    status === "COMPLETED" ||
    status === "SUCCESS" ||
    status === "RUN_SUCCEEDED"
      ? "success"
      : status === "FAILED" ||
          status === "CANCELLED" ||
          status === "ERROR" ||
        status === "RUN_FAILED" ||
        status === "TASK_CANCELLED"
        ? "danger"
        : status === "WARNING" ||
            status === "QUEUED" ||
            status === "PROCESSING" ||
            status === "SCHEDULED" ||
            status === "PAUSED" ||
            status === "EVENT_AVAILABLE" ||
            status === "TASK_SCHEDULED" ||
            status === "TASK_STARTED" ||
            status === "AWAITING_USER" ||
            status === "USER_ACTION_REQUIRED" ||
            status === "BOOKING_ASSISTANCE" ||
            status === "AWAITING_CONFIRMATION"
          ? "warning"
          : "neutral";

  return (
    <Badge variant={variant}>
      {status.replaceAll("_", " ").toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase())}
    </Badge>
  );
}

function RelativeTime({ value }: { value: string }) {
  const relative = formatRelativeTime(value);
  if (!relative) return <span>—</span>;
  return (
    <time dateTime={value} title={formatExactTime(value)}>
      {relative}
    </time>
  );
}

function WidgetHeader({
  title,
  href,
  linkLabel
}: {
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="dashboard-widget-heading">
      <h2>{title}</h2>
      {href && linkLabel ? (
        <Link className="text-link" href={href}>
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

function WidgetLoading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="dashboard-skeleton-list" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div className="dashboard-skeleton-row" key={index}>
          <div className="dashboard-skeleton-copy">
            <Skeleton className="dashboard-skeleton-title" />
            <Skeleton className="dashboard-skeleton-detail" />
          </div>
          <Skeleton className="dashboard-skeleton-badge" />
        </div>
      ))}
    </div>
  );
}

function RetryError({
  error,
  onRetry
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="dashboard-widget-error">
      <ErrorState error={error} onRetry={onRetry} />
    </div>
  );
}

export function MetricCard({
  label,
  value,
  description,
  unavailable = false,
  href
}: {
  label: string;
  value: number | string;
  description: string;
  unavailable?: boolean;
  href?: string;
}) {
  return (
    <Card className={`metric-card${unavailable ? " metric-card-unavailable" : ""}`}>
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-description">{description}</p>
      {href ? (
        <Link className="metric-link" href={href}>
          View details
        </Link>
      ) : null}
    </Card>
  );
}

export function UpcomingConcertsWidget({
  state,
  onRetry
}: {
  state: { status: "loading" } | { status: "error"; error: unknown } | {
    status: "success";
    data: ConcertDashboardData;
  };
  onRetry: () => void;
}) {
  return (
    <Card
      className="dashboard-widget"
      data-query-key={dashboardQueryKeys.concerts.join(".")}
    >
      <WidgetHeader title="Upcoming Concerts" href="/concerts" linkLabel="All concerts" />
      {state.status === "loading" ? <WidgetLoading /> : null}
      {state.status === "error" ? (
        <RetryError error={state.error} onRetry={onRetry} />
      ) : null}
      {state.status === "success" && state.data.upcoming.length === 0 ? (
        <EmptyState
          title="No upcoming concerts found"
          description="No future event dates were found in the first 100 concert results."
        />
      ) : null}
      {state.status === "success" && state.data.upcoming.length > 0 ? (
        <ul className="dashboard-list">
          {state.data.upcoming.map((concert) => (
            <ConcertRow concert={concert} key={concert.id} />
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function ConcertRow({ concert }: { concert: ConcertResponse }) {
  return (
    <li className="dashboard-list-row concert-row">
      <div className="dashboard-list-main">
        <Link className="dashboard-item-title" href="/concerts">
          {concert.name}
        </Link>
        <p className="dashboard-item-detail">
          {concert.artist} <span aria-hidden="true">·</span> {concert.venue}
        </p>
      </div>
      <div className="dashboard-row-aside">
        <StatusBadge status={concert.status} />
        {concert.eventDate ? (
          <time className="dashboard-row-time" dateTime={concert.eventDate}>
            {formatExactTime(concert.eventDate)}
          </time>
        ) : null}
      </div>
    </li>
  );
}

export function ActiveTasksWidget({
  state,
  onRetry
}: {
  state: { status: "loading" } | { status: "error"; error: unknown } | {
    status: "success";
    data: TaskDashboardData;
  };
  onRetry: () => void;
}) {
  return (
    <Card
      className="dashboard-widget"
      data-query-key={dashboardQueryKeys.tasks.join(".")}
    >
      <WidgetHeader
        title="Active Automation Tasks"
        href="/automation-tasks"
        linkLabel="All tasks"
      />
      <details className="dashboard-state-details">
        <summary>How active tasks are counted</summary>
        <p>
          Active: {activeAutomationTaskStatuses.join(", ")}. Excluded terminal
          states: {terminalTaskStates.join(", ")}.
        </p>
      </details>
      {state.status === "loading" ? <WidgetLoading /> : null}
      {state.status === "error" ? (
        <RetryError error={state.error} onRetry={onRetry} />
      ) : null}
      {state.status === "success" && state.data.tasks.length === 0 ? (
        <EmptyState
          title="No active tasks"
          description="Tasks in non-terminal operational states will appear here."
        />
      ) : null}
      {state.status === "success" && state.data.tasks.length > 0 ? (
        <ul className="dashboard-list">
          {state.data.tasks.map((task) => (
            <TaskRow task={task} key={task.id} />
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function TaskRow({ task }: { task: AutomationTaskResponse }) {
  return (
    <li className="dashboard-list-row">
      <div className="dashboard-list-main">
        <Link className="dashboard-item-title" href="/automation-tasks">
          {task.name}
        </Link>
        <Link className="dashboard-item-detail" href="/concerts">
          {task.concert.name}
        </Link>
      </div>
      <div className="dashboard-row-aside">
        <StatusBadge status={task.status} />
        {task.scheduledAt ? (
          <time className="dashboard-row-time" dateTime={task.scheduledAt}>
            Scheduled {formatExactTime(task.scheduledAt)}
          </time>
        ) : null}
        <span className="dashboard-row-time">
          Updated <RelativeTime value={task.updatedAt} />
        </span>
      </div>
    </li>
  );
}

export function NotificationsWidget({
  state,
  onRetry
}: {
  state:
    | { status: "loading" }
    | { status: "error"; error: unknown }
    | { status: "success"; data: NotificationDashboardData };
  onRetry: () => void;
}) {
  return (
    <Card
      className="dashboard-widget"
      data-query-key={dashboardQueryKeys.notifications.join(".")}
    >
      <WidgetHeader
        title="Recent Notifications"
        href="/notifications"
        linkLabel="All notifications"
      />
      {state.status === "loading" ? <WidgetLoading rows={4} /> : null}
      {state.status === "error" ? (
        <RetryError error={state.error} onRetry={onRetry} />
      ) : null}
      {state.status === "success" &&
      state.data.notifications.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="New notifications will appear here."
        />
      ) : null}
      {state.status === "success" &&
      state.data.notifications.length > 0 ? (
        <ul className="dashboard-list">
          {state.data.notifications.map((notification) => (
            <NotificationRow
              notification={notification}
              key={notification.id}
            />
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function NotificationRow({
  notification
}: {
  notification: NotificationResponse;
}) {
  const readLabel = notification.isRead ? "Read" : "Unread";
  return (
    <li className="dashboard-list-row notification-row">
      <span
        className={`notification-indicator${notification.isRead ? "" : " notification-indicator-unread"}`}
        role="img"
        aria-label={readLabel}
        title={readLabel}
      />
      <div className="dashboard-list-main">
        <p className="dashboard-item-title">{notification.title}</p>
        <p className="dashboard-item-detail">{notification.message}</p>
      </div>
      <div className="dashboard-row-aside">
        <StatusBadge status={notification.type} />
        <RelativeTime value={notification.createdAt} />
      </div>
    </li>
  );
}

export function RecentRunsWidget() {
  return (
    <Card className="dashboard-widget runs-unavailable">
      <WidgetHeader title="Recent Automation Runs" href="/runs" linkLabel="All runs" />
      <div className="runs-limitation" role="status">
        <p>
          Recent runs and succeeded/failed totals are not available from the
          current API. Runs can only be listed for a specific task.
        </p>
        <p>
          The API needs a paginated global runs endpoint with task names, plus
          status totals, before this dashboard can show accurate run data.
        </p>
      </div>
    </Card>
  );
}

export function RefreshControl({
  onRefresh,
  isRefreshing,
  lastUpdated
}: {
  onRefresh: () => void;
  isRefreshing: boolean;
  lastUpdated: string | null;
}) {
  return (
    <div className="dashboard-refresh">
      <p className="dashboard-updated" role="status" aria-live="polite">
        {lastUpdated
          ? `Last refreshed ${formatExactTime(lastUpdated)}`
          : "Waiting for first refresh"}
      </p>
      <Button
        type="button"
        variant="secondary"
        onClick={onRefresh}
        disabled={isRefreshing}
      >
        {isRefreshing ? "Refreshing…" : "Refresh"}
      </Button>
    </div>
  );
}
