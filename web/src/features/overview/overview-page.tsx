"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  DASHBOARD_REFRESH_INTERVAL_MS,
  calculateDashboardMetrics,
  fetchDashboardData,
  type ConcertDashboardData,
  type DashboardWidgetState,
  type NotificationDashboardData,
  type TaskDashboardData
} from "./dashboard-data";
import {
  ActiveTasksWidget,
  MetricCard,
  NotificationsWidget,
  RecentRunsWidget,
  RefreshControl,
  UpcomingConcertsWidget
} from "./dashboard-widgets";

interface DashboardPageState {
  concerts: DashboardWidgetState<ConcertDashboardData>;
  tasks: DashboardWidgetState<TaskDashboardData>;
  notifications: DashboardWidgetState<NotificationDashboardData>;
}

const initialState: DashboardPageState = {
  concerts: { status: "loading" },
  tasks: { status: "loading" },
  notifications: { status: "loading" }
};

export function OverviewPage() {
  const [dashboard, setDashboard] = useState<DashboardPageState>(initialState);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(true);

  const refresh = useCallback(() => {
    setRefreshVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      setIsRefreshing(true);
      const data = await fetchDashboardData(controller.signal);
      if (!active) return;
      setDashboard(data);
      setLastUpdated(new Date().toISOString());
      setIsRefreshing(false);
      timeout = setTimeout(load, DASHBOARD_REFRESH_INTERVAL_MS);
    };

    void load();
    return () => {
      active = false;
      controller.abort();
      if (timeout !== undefined) clearTimeout(timeout);
    };
  }, [refreshVersion]);

  const metrics = calculateDashboardMetrics(
    dashboard.concerts.status === "success"
      ? dashboard.concerts.data.total
      : null,
    dashboard.tasks.status === "success"
      ? [dashboard.tasks.data.total]
      : null
  );

  return (
    <div className="page-content dashboard-page">
      <div className="dashboard-page-heading">
        <div className="page-heading-copy">
          <p className="eyebrow">WORKSPACE</p>
          <h1>Overview</h1>
          <p className="page-description">
            A quick view of your concerts, automation activity, and
            notifications.
          </p>
        </div>
        <RefreshControl
          onRefresh={refresh}
          isRefreshing={isRefreshing}
          lastUpdated={lastUpdated}
        />
      </div>

      <section className="quick-actions" aria-label="Quick actions">
        <Link className="button button-primary" href="/concerts">
          Create Concert
        </Link>
        <Link className="button button-secondary" href="/automation-tasks">
          Create Automation Task
        </Link>
        <Link className="button button-secondary" href="/runs">
          View All Runs
        </Link>
        <Link className="button button-secondary" href="/notifications">
          View All Notifications
        </Link>
      </section>

      <section className="dashboard-metrics" aria-label="Summary metrics">
        <MetricCard
          label="Total Concerts"
          value={
            metrics.totalConcerts ??
            (dashboard.concerts.status === "loading" ? "—" : "Unavailable")
          }
          description="All concerts in your workspace"
          unavailable={dashboard.concerts.status === "error"}
          href="/concerts"
        />
        <MetricCard
          label="Active Tasks"
          value={
            metrics.activeTasks ??
            (dashboard.tasks.status === "loading" ? "—" : "Unavailable")
          }
          description="All non-terminal task states"
          unavailable={dashboard.tasks.status === "error"}
          href="/automation-tasks"
        />
        <MetricCard
          label="Successful Runs"
          value="Unavailable"
          description="The API has no global run totals"
          unavailable
          href="/runs"
        />
        <MetricCard
          label="Failed Runs"
          value="Unavailable"
          description="The API has no global run totals"
          unavailable
          href="/runs"
        />
      </section>

      <section className="dashboard-grid" aria-label="Dashboard details">
        <RecentRunsWidget />
        <UpcomingConcertsWidget
          state={dashboard.concerts}
          onRetry={refresh}
        />
        <ActiveTasksWidget state={dashboard.tasks} onRetry={refresh} />
        <NotificationsWidget
          state={dashboard.notifications}
          onRetry={refresh}
        />
      </section>
    </div>
  );
}
