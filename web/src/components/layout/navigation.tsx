"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigationItems = [
  { href: "/", label: "Overview" },
  { href: "/concerts", label: "Concerts" },
  { href: "/automation-tasks", label: "Automation Tasks" },
  { href: "/runs", label: "Runs" },
  { href: "/notifications", label: "Notifications" },
  { href: "/preferences", label: "Preferences" }
] as const;

export function Navigation() {
  const pathname = usePathname();

  return (
    <nav className="primary-navigation" aria-label="Main navigation">
      {navigationItems.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            className={`navigation-link${active ? " navigation-link-active" : ""}`}
            href={href}
            aria-current={active ? "page" : undefined}
          >
            <span className="navigation-indicator" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
