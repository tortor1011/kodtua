import {
  AutomationStatus,
  getPrismaClient,
  Prisma,
  type PrismaClient
} from "@concert/database";
import type {
  CreateAutomationTaskInput,
  ListAutomationTasksQuery,
  UpdateAutomationTaskInput
} from "./automation-task.schema.js";

const taskDetailsInclude = {
  concert: {
    select: {
      id: true,
      name: true,
      artist: true,
      venue: true,
      eventDate: true,
      saleStartsAt: true,
      status: true
    }
  },
  ticketCategory: true
} satisfies Prisma.AutomationTaskInclude;

export type AutomationTaskDetails = Prisma.AutomationTaskGetPayload<{
  include: typeof taskDetailsInclude;
}>;

export interface AutomationTaskListResult {
  tasks: AutomationTaskDetails[];
  total: number;
}

export type DeleteAutomationTaskResult = "deleted" | "not_found" | "has_history";

export interface AutomationTaskRepositoryPort {
  concertExists(concertId: string): Promise<boolean>;
  ticketCategoryBelongsToConcert(
    ticketCategoryId: string,
    concertId: string
  ): Promise<boolean>;
  list(query: ListAutomationTasksQuery): Promise<AutomationTaskListResult>;
  findById(id: string): Promise<AutomationTaskDetails | null>;
  create(
    data: CreateAutomationTaskInput,
    scheduledAt: Date | null,
    status: AutomationStatus
  ): Promise<AutomationTaskDetails>;
  update(
    id: string,
    expectedStatus: AutomationStatus,
    data: UpdateAutomationTaskInput,
    scheduledAt: Date | null | undefined,
    status: AutomationStatus
  ): Promise<boolean>;
  transition(
    id: string,
    currentState: AutomationStatus,
    requestedTargetState: AutomationStatus
  ): Promise<boolean>;
  delete(id: string): Promise<DeleteAutomationTaskResult>;
}

const orderByField: Record<
  ListAutomationTasksQuery["sortBy"],
  keyof Prisma.AutomationTaskOrderByWithRelationInput
> = {
  createdAt: "createdAt",
  updatedAt: "updatedAt",
  scheduledAt: "scheduledAt",
  name: "name"
};

export class AutomationTaskRepository implements AutomationTaskRepositoryPort {
  constructor(private readonly prisma?: PrismaClient) {}

  private get client(): PrismaClient {
    return this.prisma ?? getPrismaClient();
  }

  async concertExists(concertId: string): Promise<boolean> {
    const concert = await this.client.concert.findUnique({
      where: { id: concertId },
      select: { id: true }
    });
    return concert !== null;
  }

  async ticketCategoryBelongsToConcert(
    ticketCategoryId: string,
    concertId: string
  ): Promise<boolean> {
    const category = await this.client.ticketCategory.findFirst({
      where: { id: ticketCategoryId, concertId },
      select: { id: true }
    });
    return category !== null;
  }

  async list(
    query: ListAutomationTasksQuery
  ): Promise<AutomationTaskListResult> {
    const prisma = this.client;
    const where: Prisma.AutomationTaskWhereInput = {
      ...(query.concertId ? { concertId: query.concertId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: "insensitive" } }
        : {})
    };

    const [tasks, total] = await prisma.$transaction(
      [
        prisma.automationTask.findMany({
          where,
          include: taskDetailsInclude,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: { [orderByField[query.sortBy]]: query.sortOrder }
        }),
        prisma.automationTask.count({ where })
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    );
    return { tasks, total };
  }

  findById(id: string): Promise<AutomationTaskDetails | null> {
    return this.client.automationTask.findUnique({
      where: { id },
      include: taskDetailsInclude
    });
  }

  create(
    data: CreateAutomationTaskInput,
    scheduledAt: Date | null,
    status: AutomationStatus
  ): Promise<AutomationTaskDetails> {
    const taskData: Prisma.AutomationTaskCreateInput = {
      name: data.name,
      status,
      scheduledAt,
      ...(data.config !== undefined ? { config: data.config } : {}),
      concert: { connect: { id: data.concertId } },
      ...(data.ticketCategoryId
        ? { ticketCategory: { connect: { id: data.ticketCategoryId } } }
        : {})
    };
    return this.client.automationTask.create({
      data: taskData,
      include: taskDetailsInclude
    });
  }

  async update(
    id: string,
    expectedStatus: AutomationStatus,
    data: UpdateAutomationTaskInput,
    scheduledAt: Date | null | undefined,
    status: AutomationStatus
  ): Promise<boolean> {
    const result = await this.client.automationTask.updateMany({
      where: { id, status: expectedStatus },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(scheduledAt !== undefined ? { scheduledAt } : {}),
        ...(data.ticketCategoryId !== undefined
          ? { ticketCategoryId: data.ticketCategoryId }
          : {}),
        ...(data.config !== undefined ? { config: data.config } : {}),
        status
      }
    });
    return result.count === 1;
  }

  async transition(
    id: string,
    currentState: AutomationStatus,
    requestedTargetState: AutomationStatus
  ): Promise<boolean> {
    const result = await this.client.automationTask.updateMany({
      where: { id, status: currentState },
      data: { status: requestedTargetState }
    });
    return result.count === 1;
  }

  async delete(id: string): Promise<DeleteAutomationTaskResult> {
    return this.client.$transaction(
      async (transaction) => {
        const deleted = await transaction.automationTask.deleteMany({
          where: { id, runs: { none: {} } }
        });
        if (deleted.count === 1) {
          return "deleted";
        }

        const task = await transaction.automationTask.findUnique({
          where: { id },
          select: { id: true }
        });
        if (!task) {
          return "not_found";
        }
        return "has_history";
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  }
}
