import { describe, expect, it } from "vitest";
import { processConcertMonitorJob } from "./processor.js";

describe("processConcertMonitorJob", () => {
  it("processes a valid health-check job", async () => {
    const result = await processConcertMonitorJob({
      id: "job-123",
      name: "health-check",
      data: {
        requestedBy: "unit-test",
        requestedAt: "2026-12-06T12:00:00.000Z",
        note: "hello"
      }
    });

    expect(result.ok).toBe(true);
    expect(result.jobName).toBe("health-check");
    expect(result.requestedBy).toBe("unit-test");
    expect(result.note).toBe("hello");
  });

  it("rejects invalid job payloads", async () => {
    await expect(
      processConcertMonitorJob({
        id: "job-456",
        name: "health-check",
        data: { requestedBy: "" }
      })
    ).rejects.toThrow();
  });

  it("rejects unsupported job names", async () => {
    await expect(
      processConcertMonitorJob({
        id: "job-789",
        name: "unknown-job",
        data: {}
      })
    ).rejects.toThrow(/Unsupported job name/);
  });
});
