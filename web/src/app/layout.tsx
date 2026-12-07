import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ApplicationShell } from "../components/layout/application-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Concert Desk | Concert Booking Assistant",
    template: "%s | Concert Desk"
  },
  description: "Personal workspace for concert planning and user-controlled booking preparation."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="th">
      <body>
        <ApplicationShell>{children}</ApplicationShell>
      </body>
    </html>
  );
}
