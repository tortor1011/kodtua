import {
  AutomationStatus,
  Prisma,
  type TicketCategory
} from "@concert/database";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import type {
  LifecycleNotificationInput,
  LifecycleNotificationPort,
  NotificationCreateOutcome
} from "@concert/notifications";
import type {
  AutomationTaskDetails,
  AutomationTaskListResult,
  AutomationTaskRepositoryPort,
  DeleteAutomationTaskResult
} from "./automation-task.repository.js";
import type {
  CreateAutomationTaskInput,
  ListAutomationTasksQuery,
  UpdateAutomationTaskInput
} from "./automation-task.schema.js";

const concertId = "550e8400-e29b-41d4-a716-446655440000";
const secondConcertId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";
const categoryId = "7ba7b810-9dad-41d1-80b4-00c04fd430c8";
const foreignCategoryId = "7ba7b811-9dad-41d1-80b4-00c04fd430c8";
const firstTaskId = "8ba7b810-9dad-41d1-80b4-00c04fd430c8";
const secondTaskId = "8ba7b811-9dad-41d1-80b4-00c04fd430c8";

class RecordingLifecycleNotifications implements LifecycleNotificationPort {
  readonly events: LifecycleNotificationInput[] = [];

  async createLifecycleNotification(
    input: LifecycleNotificationInput
  ): Promise<NotificationCreateOutcome> {
    this.events.push(input);
    return "created";
  }
}

function category(id: string, parentConcertId: string): TicketCategory {
  const timestamp = new Date("2026-01-01T00:00:00.000Z");
  return {
    id,
    concertId: parentConcertId,
    name: id === categoryId ? "VIP" : "Other VIP",
    price: new Prisma.Decimal("5000"),
    currency: "THB",
    totalSeats: 100,
    availableSeats: 90,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

function concertDetails(parentConcertId: string) {
  return {
    id: parentConcertId,
    name: parentConcertId === concertId ? "World Tour" : "City Festival",
    artist: "Example Artist",
    venue: "Bangkok Arena",
    eventDate: new Date("2027-03-20T19:00:00.000Z"),
    saleStartsAt: new Date("2027-01-15T10:00:00.000Z"),
    status: "UPCOMING" as const
  };
}

function makeTask(
  id: string,
  name: string,
  status = AutomationStatus.IDLE,
  parentConcertId = concertId,
  ticketCategoryId: string | null = null,
  scheduledAt: Date | null = null
): AutomationTaskDetails {
  const timestamp = new Date("2026-01-01T00:00:00.000Z");
  const relatedCategory =
    ticketCategoryId === categoryId
      ? category(categoryId, concertId)
      : ticketCategoryId === foreignCategoryId
        ? category(foreignCategoryId, secondConcertId)
        : null;
  return {
    id,
    concertId: parentConcertId,
    ticketCategoryId,
    name,
    status,
    scheduledAt,
    config: null,
    lastRunAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    concert: concertDetails(parentConcertId),
    ticketCategory: relatedCategory
  };
}

class InMemoryAutomationTaskRepository implements AutomationTaskRepositoryPort {
  readonly concertIds = new Set([concertId, secondConcertId]);
  readonly categories = [
    category(categoryId, concertId),
    category(foreignCategoryId, secondConcertId)
  ];
  tasks: AutomationTaskDetails[] = [
    makeTask(firstTaskId, "World tour watch", AutomationStatus.IDLE),
    makeTask(
      secondTaskId,
      "City festival booking",
      AutomationStatus.SCHEDULED,
      secondConcertId,
      null,
      new Date("2099-01-01T00:00:00.000Z")
    )
  ];
  readonly history = new Set<string>();
  private nextId = 1;

  async concertExists(id: string): Promise<boolean> {
    return this.concertIds.has(id);
  }

  async ticketCategoryBelongsToConcert(
    id: string,
    parentConcertId: string
  ): Promise<boolean> {
    return this.categories.some(
      (item) => item.id === id && item.concertId === parentConcertId
    );
  }

  async list(
    query: ListAutomationTasksQuery
  ): Promise<AutomationTaskListResult> {
    let matches = [...this.tasks];
    if (query.concertId) {
      matches = matches.filter((task) => task.concertId === query.concertId);
    }
    if (query.status) {
      matches = matches.filter((task) => task.status === query.status);
    }
    if (query.search) {
      const search = query.search.toLowerCase();
      matches = matches.filter((task) =>
        task.name.toLowerCase().includes(search)
      );
    }
    matches.sort((left, right) => {
      const leftValue = left[query.sortBy];
      const rightValue = right[query.sortBy];
      const comparison =
        leftValue instanceof Date && rightValue instanceof Date
          ? leftValue.getTime() - rightValue.getTime()
          : String(leftValue ?? "").localeCompare(String(rightValue ?? ""));
      return query.sortOrder === "asc" ? comparison : -comparison;
    });
    const offset = (query.page - 1) * query.limit;
    return {
      tasks: matches.slice(offset, offset + query.limit),
      total: matches.length
    };
  }

  async findById(id: string): Promise<AutomationTaskDetails | null> {
    return this.tasks.find((task) => task.id === id) ?? null;
  }

  async create(
    data: CreateAutomationTaskInput,
    scheduledAt: Date | null,
    status: AutomationStatus
  ): Promise<AutomationTaskDetails> {
    const id = `9ba7b810-9dad-41d1-80b4-${String(this.nextId++).padStart(12, "0")}`;
    const created = makeTask(
      id,
      data.name,
      status,
      data.concertId,
      data.ticketCategoryId ?? null,
      scheduledAt
    );
    const task = {
      ...created,
      config: data.config ?? null,
      ticketCategory:
        this.categories.find((item) => item.id === data.ticketCategoryId) ??
        null
    };
    this.tasks.push(task);
    return task;
  }

  async update(
    id: string,
    expectedStatus: AutomationStatus,
    data: UpdateAutomationTaskInput,
    scheduledAt: Date | null | undefined,
    status: AutomationStatus
  ): Promise<boolean> {
    const index = this.tasks.findIndex((task) => task.id === id);
    const current = this.tasks[index];
    if (!current || current.status !== expectedStatus) {
      return false;
    }
    this.tasks[index] = {
      ...current,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(scheduledAt !== undefined ? { scheduledAt } : {}),
      ...(data.config !== undefined ? { config: data.config } : {}),
      ...(data.ticketCategoryId !== undefined
        ? {
            ticketCategoryId: data.ticketCategoryId,
            ticketCategory:
              this.categories.find(
                (item) => item.id === data.ticketCategoryId
              ) ?? null
          }
        : {}),
      status,
      updatedAt: new Date()
    };
    return true;
  }

  async transition(
    id: string,
    currentState: AutomationStatus,
    requestedTargetState: AutomationStatus
  ): Promise<boolean> {
    const task = this.tasks.find((item) => item.id === id);
    if (!task || task.status !== currentState) {
      return false;
    }
    task.status = requestedTargetState;
    task.updatedAt = new Date();
    return true;
  }

  async delete(id: string): Promise<DeleteAutomationTaskResult> {
    const index = this.tasks.findIndex((task) => task.id === id);
    if (index < 0) {
      return "not_found";
    }
    if (this.history.has(id)) {
      return "has_history";
    }
    this.tasks.splice(index, 1);
    return "deleted";
  }
}

describe("Automation Task API integration", () => {
  let repository: InMemoryAutomationTaskRepository;
  let notifications: RecordingLifecycleNotifications;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryAutomationTaskRepository();
    notifications = new RecordingLifecycleNotifications();
    app = createApp({
      corsOrigin: "http://localhost:3000",
      disableRequestLogging: true,
      automationTaskRepository: repository,
      lifecycleNotifications: notifications
    });
  });

  it("creates tasks without starting monitoring and schedules only future tasks", async () => {
    const immediate = await request(app)
      .post("/api/automation-tasks")
      .send({ concertId, name: " Manual task ", config: { retries: 2 } });
    expect(immediate.status).toBe(201);
    expect(immediate.body.data.status).toBe("IDLE");
    expect(immediate.body.data.name).toBe("Manual task");
    expect(immediate.body.data.config).toEqual({ retries: 2 });

    const future = await request(app)
      .post("/api/automation-tasks")
      .send({
        concertId,
        ticketCategoryId: categoryId,
        name: "Scheduled task",
        scheduledAt: "2099-01-01T00:00:00.000Z"
      });
    expect(future.status).toBe(201);
    expect(future.body.data.status).toBe("SCHEDULED");
    expect(future.body.data.ticketCategory.name).toBe("VIP");

    const minimal = await request(app)
      .post("/api/automation-tasks")
      .send({ concertId, name: "Minimal task" });
    expect(minimal.status).toBe(201);
    expect(minimal.body.data).toMatchObject({
      ticketCategoryId: null,
      scheduledAt: null,
      config: null,
      status: "IDLE"
    });
  });

  it("validates the concert, category ownership, required fields, and ISO dates", async () => {
    const missingConcert = await request(app)
      .post("/api/automation-tasks")
      .send({ concertId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Task" });
    expect(missingConcert.status).toBe(404);
    expect(missingConcert.body.error.code).toBe("CONCERT_NOT_FOUND");

    const wrongCategory = await request(app)
      .post("/api/automation-tasks")
      .send({ concertId, ticketCategoryId: foreignCategoryId, name: "Task" });
    expect(wrongCategory.status).toBe(400);
    expect(wrongCategory.body.error.code).toBe("INVALID_TICKET_CATEGORY");

    for (const body of [
      { concertId },
      { concertId, name: " " },
      { concertId, name: "Task", status: "MONITORING" },
      { concertId, name: "Task", scheduledAt: "next week" },
      { concertId, name: "Task", config: [] }
    ]) {
      const invalid = await request(app).post("/api/automation-tasks").send(body);
      expect(invalid.status).toBe(400);
      expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("lists with pagination, filters, search, allowlisted sorting, and metadata", async () => {
    const response = await request(app).get(
      "/api/automation-tasks?concertId=550e8400-e29b-41d4-a716-446655440000&search=TOUR&page=1&limit=1&sortBy=name&sortOrder=asc"
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe(firstTaskId);
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1
    });

    const statusFilter = await request(app).get(
      "/api/automation-tasks?status=SCHEDULED"
    );
    expect(statusFilter.body.data).toHaveLength(1);
    expect(statusFilter.body.data[0].id).toBe(secondTaskId);

    const secondPage = await request(app).get(
      "/api/automation-tasks?page=2&limit=1&sortBy=name&sortOrder=asc"
    );
    expect(secondPage.body.data).toHaveLength(1);
    expect(secondPage.body.data[0].id).toBe(firstTaskId);
    expect(secondPage.body.meta).toMatchObject({ total: 2, totalPages: 2 });

    const invalidSort = await request(app).get(
      "/api/automation-tasks?sortBy=status"
    );
    expect(invalidSort.status).toBe(400);
  });

  it("retrieves a task with its Concert and Ticket Category", async () => {
    repository.tasks[0] = makeTask(
      firstTaskId,
      "World tour watch",
      AutomationStatus.IDLE,
      concertId,
      categoryId
    );
    const response = await request(app).get(
      `/api/automation-tasks/${firstTaskId}`
    );
    expect(response.status).toBe(200);
    expect(response.body.data.concert).toMatchObject({
      id: concertId,
      name: "World Tour"
    });
    expect(response.body.data.ticketCategory).toMatchObject({
      id: categoryId,
      name: "VIP"
    });
  });

  it("updates safe fields, applies schedule rules, and rejects unsafe updates", async () => {
    const renamed = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({
        name: "Renamed",
        ticketCategoryId: categoryId,
        config: { notifications: { enabled: true } }
      });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.ticketCategoryId).toBe(categoryId);
    expect(renamed.body.data.config).toEqual({
      notifications: { enabled: true }
    });

    const wrongCategory = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ ticketCategoryId: foreignCategoryId });
    expect(wrongCategory.status).toBe(400);
    expect(wrongCategory.body.error.code).toBe("INVALID_TICKET_CATEGORY");

    const directStatus = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ status: "MONITORING" });
    expect(directStatus.status).toBe(400);

    const scheduled = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ scheduledAt: "2099-02-01T00:00:00.000Z" });
    expect(scheduled.body.data.status).toBe("SCHEDULED");

    const unscheduled = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ scheduledAt: null });
    expect(unscheduled.body.data.status).toBe("IDLE");
    expect(unscheduled.body.data.scheduledAt).toBeNull();

    const pastSchedule = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ scheduledAt: "2020-01-01T00:00:00.000Z" });
    expect(pastSchedule.body.data.status).toBe("IDLE");

    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "MONITORING" });
    const activeScheduleChange = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ scheduledAt: null });
    expect(activeScheduleChange.status).toBe(409);
    expect(activeScheduleChange.body.error.code).toBe(
      "SCHEDULED_AT_NOT_MUTABLE"
    );

    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "EVENT_AVAILABLE" });
    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "AWAITING_USER" });
    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "BOOKING_ASSISTANCE" });
    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "AWAITING_CONFIRMATION" });
    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "COMPLETED" });
    const terminalUpdate = await request(app)
      .patch(`/api/automation-tasks/${firstTaskId}`)
      .send({ name: "Cannot change" });
    expect(terminalUpdate.status).toBe(409);
    expect(terminalUpdate.body.error.code).toBe("TASK_NOT_MUTABLE");
  });

  it("persists valid transitions, supports pause/resume, and rejects invalid transitions", async () => {
    const started = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "MONITORING" });
    expect(started.status).toBe(200);
    expect(started.body.data.status).toBe("MONITORING");

    const paused = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "PAUSED" });
    expect(paused.body.data.status).toBe("PAUSED");

    const resumed = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "MONITORING" });
    expect(resumed.body.data.status).toBe("MONITORING");

    const invalid = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "COMPLETED" });
    expect(invalid.status).toBe(409);
    expect(invalid.body.error).toMatchObject({
      code: "INVALID_TASK_TRANSITION",
      details: {
        currentState: "MONITORING",
        requestedTargetState: "COMPLETED"
      }
    });

    const unknownState = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "NOT_A_STATE" });
    expect(unknownState.status).toBe(400);
  });

  it("notifies only after scheduled and lifecycle transitions succeed", async () => {
    const scheduled = await request(app)
      .post("/api/automation-tasks")
      .send({
        concertId,
        name: "Notification lifecycle",
        scheduledAt: "2099-01-01T00:00:00.000Z"
      });
    const scheduledTaskId = scheduled.body.data.id;
    expect(notifications.events.map((event) => event.type)).toEqual([
      "TASK_SCHEDULED"
    ]);

    const started = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "MONITORING" });
    expect(started.status).toBe(200);
    const invalid = await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "COMPLETED" });
    expect(invalid.status).toBe(409);

    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "EVENT_AVAILABLE" });
    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "AWAITING_USER" });
    await request(app)
      .post(`/api/automation-tasks/${firstTaskId}/transitions`)
      .send({ to: "CANCELLED" });

    expect(notifications.events.map((event) => event.type)).toEqual([
      "TASK_SCHEDULED",
      "TASK_STARTED",
      "EVENT_AVAILABLE",
      "USER_ACTION_REQUIRED",
      "TASK_CANCELLED"
    ]);
    expect(notifications.events[0]).toMatchObject({
      taskId: scheduledTaskId,
      type: "TASK_SCHEDULED"
    });
  });

  it("does not silently overwrite concurrent transition requests", async () => {
    const responses = await Promise.all([
      request(app)
        .post(`/api/automation-tasks/${firstTaskId}/transitions`)
        .send({ to: "MONITORING" }),
      request(app)
        .post(`/api/automation-tasks/${firstTaskId}/transitions`)
        .send({ to: "SCHEDULED" })
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409
    ]);
    const conflict = responses.find((response) => response.status === 409);
    expect(conflict?.body.error).toMatchObject({
      code: "INVALID_TASK_TRANSITION",
      details: {
        currentState: "MONITORING",
        requestedTargetState: "SCHEDULED"
      }
    });
  });

  it("deletes tasks without history and preserves tasks with AutomationRun history", async () => {
    const deleted = await request(app).delete(
      `/api/automation-tasks/${firstTaskId}`
    );
    expect(deleted.status).toBe(200);
    expect(await repository.findById(firstTaskId)).toBeNull();

    repository.history.add(secondTaskId);
    const protectedDelete = await request(app).delete(
      `/api/automation-tasks/${secondTaskId}`
    );
    expect(protectedDelete.status).toBe(409);
    expect(protectedDelete.body.error.code).toBe("TASK_HAS_HISTORY");
    expect(await repository.findById(secondTaskId)).not.toBeNull();
  });
});
