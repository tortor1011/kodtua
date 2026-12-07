import type { ReactNode } from "react";
import Link from "next/link";
import { Navigation } from "./navigation";

export function ApplicationShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand-link" aria-label="Concert Booking Assistant home">
          <span className="brand-mark" aria-hidden="true">CB</span>
          <span className="brand-copy">
            <strong>Concert Desk</strong>
            <span>Booking assistant</span>
          </span>
        </Link>
        <Navigation />
        <div className="sidebar-note">
          <span className="sidebar-note-dot" aria-hidden="true" />
          Your bookings stay in your hands.
        </div>
      </aside>

      <div className="workspace">
        <header className="app-header">
          <div className="header-title">
            <span className="header-kicker">PERSONAL WORKSPACE</span>
            <span className="header-description">Concerts, reminders, and activity</span>
          </div>
          <div className="profile-chip" aria-label="Personal workspace">
            <span className="profile-avatar" aria-hidden="true">Y</span>
            <span>My workspace</span>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
