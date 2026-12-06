import {
  NotificationType,
  Prisma,
  type Notification
} from "@concert/database";
import {
  NotificationService,
  type NotificationListQuery,
  type NotificationListResult,
  type NotificationRepositoryPort,
  type CreateLifecycleNotificationRecord,
  type UpdateNotificationPreferences
} from "@concert/notifications";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";

const firstId = "550e8400-e29b-41d4-a716-446655440000";
const secondId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";
const thirdId = "7ba7b810-9dad-41d1-80b4-00c04fd430c8";
const taskId = "8ba7b810-9dad-41d1-80b4-00c04fd430c8";
const firstRunId = "9ba7b810-9dad-41d1-80b4-00c04fd430c8";
const secondRunId = "aba7b810-9dad-41d1-80b4-00c04fd430c8";

function notification(
  id: string,
  type: NotificationType,
  createdAt: Date,
  isRead = false,
  runId: string | null = null
): Notification {
  return {
    id,
    concertId: null,
    taskId,
    runId,
    title: "Test notification",
    message: "A test lifecycle event occurred.",
    type,
    isRead,
    readAt: isRead ? createdAt : null,
    deduplicationKey: `${type}:${runId ?? id}`,
    metadata: null,
    createdAt,
    updatedAt: createdAt
  };
}

class InMemoryNotificationRepository implements NotificationRepositoryPort {
  preferences: Record<string, boolean> | null = null;
  notifications: Notification[] = [
    notification(
      firstId,
      NotificationType.RUN_FAILED,
      new Date("2026-12-01T10:00:00.000Z"),
      false,
      firstRunId
    ),
    notification(
      secondId,
      NotificationType.RUN_FAILED,
      new Date("2026-12-02T10:00:00.000Z"),
      false,
      secondRunId
    ),
    notification(
      thirdId,
      NotificationType.RUN_SUCCEEDED,
      new Date("2026-12-03T10:00:00.000Z"),
      true
    )
  ];
  private nextId = 1;

  async getPreferenceValue(): Promise<Prisma.JsonValue | null> {
    return this.preferences;
  }

  async upsertPreferencePatch(
    patch: UpdateNotificationPreferences
  ): Promise<Prisma.JsonValue> {
    this.preferences = { ...(this.preferences ?? {}), ...patch };
    return this.preferences;
  }

  async createIfAbsent(
    record: CreateLifecycleNotificationRecord
  ): Promise<boolean> {
    if (
      this.notifications.some(
        (item) => item.deduplicationKey === record.deduplicationKey
      )
    ) {
      return false;
    }
    const now = new Date();
    this.notifications.push({
      id: `bba7b810-9dad-41d1-80b4-${String(this.nextId++).padStart(12, "0")}`,
      concertId: record.concertId ?? null,
      taskId: record.taskId,
      runId: record.runId ?? null,
      title: record.title,
      message: record.message,
      type: record.type,
      isRead: false,
      readAt: null,
      deduplicationKey: record.deduplicationKey,
      metadata: record.metadata,
      createdAt: now,
      updatedAt: now
    });
    return true;
  }

  async list(query: NotificationListQuery): Promise<NotificationListResult> {
    let matches = [...this.notifications];
    if (query.isRead !== undefined) {
      matches = matches.filter((item) => item.isRead === query.isRead);
    }
    if (query.type) {
      matches = matches.filter((item) => item.type === query.type);
    }
    matches.sort((left, right) => {
      const difference = left.createdAt.getTime() - right.createdAt.getTime();
      return query.sortOrder === "asc" ? difference : -difference;
    });
    const offset = (query.page - 1) * query.limit;
    return {
      notifications: matches.slice(offset, offset + query.limit),
      total: matches.length
    };
  }

  async findById(id: string): Promise<Notification | null> {
    return this.notifications.find((item) => item.id === id) ?? null;
  }

  async markRead(id: string, readAt: Date): Promise<Notification | null> {
    const item = this.notifications.find((entry) => entry.id === id);
    if (!item) {
      return null;
    }
    if (!item.isRead) {
      item.isRead = true;
      item.readAt = readAt;
      item.updatedAt = readAt;
    }
    return item;
  }

  async markAllRead(readAt: Date): Promise<number> {
    const unread = this.notifications.filter((item) => !item.isRead);
    for (const item of unread) {
      item.isRead = true;
      item.readAt = readAt;
      item.updatedAt = readAt;
    }
    return unread.length;
  }

  async delete(id: string): Promise<boolean> {
    const length = this.notifications.length;
    this.notifications = this.notifications.filter((item) => item.id !== id);
    return this.notifications.length !== length;
  }
}

describe("Notification and preference API", () => {
  let repository: InMemoryNotificationRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryNotificationRepository();
    app = createApp({
      corsOrigin: "http://localhost:3000",
      disableRequestLogging: true,
      notificationService: new NotificationService(repository)
    });
  });

  it("lists notifications with pagination, read and type filters, and sort order", async () => {
    const response = await request(app).get(
      "/api/notifications?page=1&limit=1&isRead=false&type=RUN_FAILED&sortBy=createdAt&sortOrder=desc"
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe(secondId);
    expect(response.body.meta).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2
    });
    expect(
      (
        await request(app).get(
          "/api/notifications?isRead=true&type=RUN_SUCCEEDED"
        )
      ).body.data
    ).toHaveLength(1);
  });

  it("gets notifications and returns a stable 404 for missing records", async () => {
    const found = await request(app).get(`/api/notifications/${firstId}`);
    expect(found.status).toBe(200);
    expect(found.body.data).toMatchObject({
      id: firstId,
      type: "RUN_FAILED",
      taskId,
      runId: firstRunId
    });

    const missing = await request(app).get(
      "/api/notifications/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    );
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOTIFICATION_NOT_FOUND");
  });

  it("marks notifications as read idempotently and reports missing records", async () => {
    const first = await request(app).patch(
      `/api/notifications/${firstId}/read`
    );
    const firstReadAt = first.body.data.readAt;
    expect(first.status).toBe(200);
    expect(first.body.data.isRead).toBe(true);

    const repeated = await request(app).patch(
      `/api/notifications/${firstId}/read`
    );
    expect(repeated.body.data.readAt).toBe(firstReadAt);

    const missing = await request(app).patch(
      "/api/notifications/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/read"
    );
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOTIFICATION_NOT_FOUND");
  });

  it("marks all unread notifications with one timestamp", async () => {
    const response = await request(app).patch("/api/notifications/read-all");

    expect(response.status).toBe(200);
    expect(response.body.data.updatedCount).toBe(2);
    const readAtValues = repository.notifications
      .filter((item) => item.id === firstId || item.id === secondId)
      .map((item) => item.readAt?.toISOString());
    expect(new Set(readAtValues).size).toBe(1);
  });

  it("deletes only the notification record and returns 404 when missing", async () => {
    const deleted = await request(app).delete(
      `/api/notifications/${firstId}`
    );
    expect(deleted.status).toBe(200);
    expect(repository.notifications).toHaveLength(2);
    expect(repository.notifications.some((item) => item.taskId === taskId)).toBe(
      true
    );

    const missing = await request(app).delete(
      "/api/notifications/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    );
    expect(missing.status).toBe(404);
  });

  it("returns defaults on concurrent first access without inserting duplicate preferences", async () => {
    const responses = await Promise.all([
      request(app).get("/api/preferences"),
      request(app).get("/api/preferences")
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(responses[0]?.body.data).toMatchObject({
      inAppEnabled: true,
      taskScheduledEnabled: true,
      taskStartedEnabled: true,
      runFailedEnabled: true
    });
    expect(repository.preferences).toBeNull();
  });

  it("updates allowed preferences, rejects user identity fields, and retains notifications", async () => {
    const updated = await request(app)
      .patch("/api/preferences")
      .send({ inAppEnabled: false, runFailedEnabled: false });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      inAppEnabled: false,
      runFailedEnabled: false,
      taskStartedEnabled: true
    });

    const invalid = await request(app)
      .patch("/api/preferences")
      .send({ userId: "another-user" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");

    const list = await request(app).get("/api/notifications");
    expect(list.body.data).toHaveLength(3);
  });

  it("rejects unknown notification query fields and invalid types", async () => {
    const unknownField = await request(app).get(
      "/api/notifications?sortBy=message"
    );
    expect(unknownField.status).toBe(400);

    const invalidType = await request(app).get(
      "/api/notifications?type=UNSUPPORTED"
    );
    expect(invalidType.status).toBe(400);
  });
});
