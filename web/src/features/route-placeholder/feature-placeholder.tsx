import { EmptyState } from "../../components/feedback/states";

const sections: Record<string, { title: string; description: string }> = {
  concerts: {
    title: "Concerts",
    description: "Concert browsing and management will be added in a later phase."
  },
  "automation-tasks": {
    title: "Automation Tasks",
    description: "Task setup and management will be added in a later phase."
  },
  runs: {
    title: "Runs",
    description: "Run history and details will be added in a later phase."
  },
  notifications: {
    title: "Notifications",
    description: "Your notifications will appear here in a later phase."
  },
  preferences: {
    title: "Preferences",
    description: "Notification and workspace preferences will be added in a later phase."
  }
};

export function getSection(section: string) {
  return sections[section];
}

export function FeaturePlaceholder({ section }: { section: string }) {
  const feature = sections[section];
  if (!feature) return null;

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE</p>
          <h1>{feature.title}</h1>
          <p className="page-description">{feature.description}</p>
        </div>
      </div>
      <EmptyState
        title={`${feature.title} is not available yet`}
        description="This route is in place while its feature is prepared."
      />
    </div>
  );
}
