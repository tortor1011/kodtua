import { AutomationStatus } from "@concert/database";
import {
  NotificationService,
  safelyCreateLifecycleNotification,
  type LifecycleNotificationPort
} from "@concert/notifications";
import { buildPaginationMeta } from "../../lib/response.js";
import { ApiError } from "../../lib/errors.js";
import type { PaginationMeta } from "../../types/api.js";
import {
  canTransitionTask,
  terminalTaskStates
} from "./automation-task.state-machine.js";
import type {
  CreateAutomationTaskInput,
  ListAutomationTasksQuery,
  UpdateAutomationTaskInput
} from "./automation-task.schema.js";
import {
  AutomationTaskRepository,
  type AutomationTaskRepositoryPort,
  type AutomationTaskDetails
} from "./automation-task.repository.js";

export interface ListedAutomationTasks {
  tasks: AutomationTaskDetails[];
  meta: PaginationMeta;
}

export class AutomationTaskService {
  constructor(
    private readonly repository: AutomationTaskRepositoryPort =
      new AutomationTaskRepository(),
    private readonly notifications: LifecycleNotificationPort =
      new NotificationService()
  ) {}

  async list(query: ListAutomationTasksQuery): Promise<ListedAutomationTasks> {
    const result = await this.repository.list(query);
    return {
      tasks: result.tasks,
      meta: buildPaginationMeta(query.page, query.limit, result.total)
    };
  }

  async get(id: string): Promise<AutomationTaskDetails> {
    const task = await this.repository.findById(id);
    if (!task) {
      throw ApiError.automationTaskNotFound();
    }
    return task;
  }

  async create(data: CreateAutomationTaskInput): Promise<AutomationTaskDetails> {
    if (!(await this.repository.concertExists(data.concertId))) {
      throw ApiError.concertNotFound();
    }
    if (
      data.ticketCategoryId &&
      !(await this.repository.ticketCategoryBelongsToConcert(
        data.ticketCategoryId,
        data.concertId
      ))
    ) {
      throw ApiError.invalidTicketCategory();
    }

    const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
    const status =
      scheduledAt && scheduledAt.getTime() > Date.now()
        ? AutomationStatus.SCHEDULED
        : AutomationStatus.IDLE;
    const task = await this.repository.create(data, scheduledAt, status);
    if (status === AutomationStatus.SCHEDULED && scheduledAt) {
      await safelyCreateLifecycleNotification(this.notifications, {
        type: "TASK_SCHEDULED",
        taskId: task.id,
        taskName: task.name,
        concertId: task.concert.id,
        concertName: task.concert.name,
        eventId: scheduledAt.toISOString(),
        scheduledAt: scheduledAt.toISOString()
      });
    }
    return task;
  }

  async update(
    id: string,
    data: UpdateAutomationTaskInput
  ): Promise<AutomationTaskDetails> {
    const task = await this.get(id);
    if (terminalTaskStates.includes(task.status)) {
      throw ApiError.taskNotMutable();
    }
    if (
      data.scheduledAt !== undefined &&
      task.status !== AutomationStatus.IDLE &&
      task.status !== AutomationStatus.SCHEDULED
    ) {
      throw ApiError.scheduledAtNotMutable();
    }
    if (
      data.ticketCategoryId &&
      !(await this.repository.ticketCategoryBelongsToConcert(
        data.ticketCategoryId,
        task.concertId
      ))
    ) {
      throw ApiError.invalidTicketCategory();
    }

    let scheduledAt: Date | null | undefined;
    let nextStatus = task.status;
    if (data.scheduledAt !== undefined) {
      scheduledAt =
        data.scheduledAt === null ? null : new Date(data.scheduledAt);
      nextStatus =
        scheduledAt && scheduledAt.getTime() > Date.now()
          ? AutomationStatus.SCHEDULED
          : AutomationStatus.IDLE;
      if (!canTransitionTask(task.status, nextStatus) && task.status !== nextStatus) {
        throw ApiError.invalidTaskTransition(task.status, nextStatus);
      }
    }

    const updated = await this.repository.update(
      id,
      task.status,
      data,
      scheduledAt,
      nextStatus
    );
    if (!updated) {
      const currentTask = await this.repository.findById(id);
      if (!currentTask) {
        throw ApiError.automationTaskNotFound();
      }
      throw ApiError.conflict("Automation task changed during update", {
        currentState: currentTask.status
      });
    }
    const updatedTask = await this.get(id);
    const scheduleChanged =
      data.scheduledAt !== undefined &&
      (scheduledAt?.getTime() ?? null) !==
        (task.scheduledAt?.getTime() ?? null);
    if (
      scheduleChanged &&
      updatedTask.status === AutomationStatus.SCHEDULED &&
      updatedTask.scheduledAt
    ) {
      await safelyCreateLifecycleNotification(this.notifications, {
        type: "TASK_SCHEDULED",
        taskId: updatedTask.id,
        taskName: updatedTask.name,
        concertId: updatedTask.concert.id,
        concertName: updatedTask.concert.name,
        eventId: updatedTask.updatedAt.toISOString(),
        scheduledAt: updatedTask.scheduledAt.toISOString()
      });
    }
    return updatedTask;
  }

  async transition(
    id: string,
    requestedTargetState: AutomationStatus
  ): Promise<AutomationTaskDetails> {
    const task = await this.get(id);
    if (!canTransitionTask(task.status, requestedTargetState)) {
      throw ApiError.invalidTaskTransition(task.status, requestedTargetState);
    }

    const transitioned = await this.repository.transition(
      id,
      task.status,
      requestedTargetState
    );
    if (!transitioned) {
      const currentTask = await this.repository.findById(id);
      if (!currentTask) {
        throw ApiError.automationTaskNotFound();
      }
      throw ApiError.invalidTaskTransition(
        currentTask.status,
        requestedTargetState
      );
    }
    const updatedTask = await this.get(id);
    const notificationType = this.notificationTypeForTransition(
      requestedTargetState
    );
    if (notificationType) {
      await safelyCreateLifecycleNotification(this.notifications, {
        type: notificationType,
        taskId: updatedTask.id,
        taskName: updatedTask.name,
        concertId: updatedTask.concert.id,
        concertName: updatedTask.concert.name,
        eventId:
          requestedTargetState === AutomationStatus.SCHEDULED &&
          updatedTask.scheduledAt
            ? updatedTask.scheduledAt.toISOString()
            : updatedTask.updatedAt.toISOString(),
        ...(updatedTask.scheduledAt
          ? { scheduledAt: updatedTask.scheduledAt.toISOString() }
          : {})
      });
    }
    return updatedTask;
  }

  async delete(id: string): Promise<void> {
    const result = await this.repository.delete(id);
    if (result === "not_found") {
      throw ApiError.automationTaskNotFound();
    }
    if (result === "has_history") {
      throw ApiError.taskHasHistory();
    }
  }

  private notificationTypeForTransition(
    target: AutomationStatus
  ):
    | "TASK_SCHEDULED"
    | "TASK_STARTED"
    | "EVENT_AVAILABLE"
    | "USER_ACTION_REQUIRED"
    | "TASK_CANCELLED"
    | null {
    switch (target) {
      case AutomationStatus.SCHEDULED:
        return "TASK_SCHEDULED";
      case AutomationStatus.MONITORING:
        return "TASK_STARTED";
      case AutomationStatus.EVENT_AVAILABLE:
        return "EVENT_AVAILABLE";
      case AutomationStatus.AWAITING_USER:
        return "USER_ACTION_REQUIRED";
      case AutomationStatus.CANCELLED:
        return "TASK_CANCELLED";
      default:
        return null;
    }
  }
}
