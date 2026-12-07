import { EmptyState } from "../../components/feedback/states";
import { Badge, Card } from "../../components/ui";

export function OverviewPage() {
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Welcome to your workspace</h1>
          <p className="page-description">
            Your concert planning foundation is ready. Feature data will appear here as it is connected.
          </p>
        </div>
        <Badge>Foundation</Badge>
      </div>
      <Card className="overview-card">
        <EmptyState
          title="Your workspace is ready"
          description="Concerts, automation tasks, and activity will be available here in a later phase."
        />
      </Card>
    </div>
  );
}
