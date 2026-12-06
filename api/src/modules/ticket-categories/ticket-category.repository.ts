import {
  getPrismaClient,
  Prisma,
  type PrismaClient,
  type TicketCategory
} from "@concert/database";
import type {
  CreateTicketCategoryInput,
  ListTicketCategoriesQuery,
  TicketCategorySeatCounts,
  UpdateTicketCategoryInput
} from "./ticket-category.schema.js";

export interface TicketCategoryListResult {
  categories: TicketCategory[];
  total: number;
}

export interface TicketCategoryRepositoryPort {
  concertExists(concertId: string): Promise<boolean>;
  list(
    concertId: string,
    query: ListTicketCategoriesQuery
  ): Promise<TicketCategoryListResult>;
  findById(id: string): Promise<TicketCategory | null>;
  create(
    concertId: string,
    data: CreateTicketCategoryInput
  ): Promise<TicketCategory>;
  update(
    id: string,
    data: UpdateTicketCategoryInput,
    validateFinalSeatCounts: (seats: TicketCategorySeatCounts) => void
  ): Promise<TicketCategory | null>;
  delete(id: string): Promise<boolean>;
}

const orderByField: Record<
  ListTicketCategoriesQuery["sortBy"],
  keyof Prisma.TicketCategoryOrderByWithRelationInput
> = {
  name: "name",
  price: "price",
  createdAt: "createdAt",
  updatedAt: "updatedAt"
};

export class TicketCategoryRepository implements TicketCategoryRepositoryPort {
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

  async list(
    concertId: string,
    query: ListTicketCategoriesQuery
  ): Promise<TicketCategoryListResult> {
    const prisma = this.client;
    const where: Prisma.TicketCategoryWhereInput = { concertId };
    const [categories, total] = await prisma.$transaction(
      [
        prisma.ticketCategory.findMany({
          where,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: {
            [orderByField[query.sortBy]]: query.sortOrder
          }
        }),
        prisma.ticketCategory.count({ where })
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    );
    return { categories, total };
  }

  findById(id: string): Promise<TicketCategory | null> {
    return this.client.ticketCategory.findUnique({ where: { id } });
  }

  create(
    concertId: string,
    data: CreateTicketCategoryInput
  ): Promise<TicketCategory> {
    const { price, ...fields } = data;
    return this.client.ticketCategory.create({
      data: {
        ...fields,
        concertId,
        price: new Prisma.Decimal(price)
      }
    });
  }

  async update(
    id: string,
    data: UpdateTicketCategoryInput,
    validateFinalSeatCounts: (seats: TicketCategorySeatCounts) => void
  ): Promise<TicketCategory | null> {
    try {
      return await this.client.$transaction(
        async (transaction) => {
          const current = await transaction.ticketCategory.findUnique({
            where: { id },
            select: { totalSeats: true, availableSeats: true }
          });
          if (!current) {
            return null;
          }

          validateFinalSeatCounts({
            totalSeats:
              data.totalSeats === undefined
                ? current.totalSeats
                : data.totalSeats,
            availableSeats:
              data.availableSeats === undefined
                ? current.availableSeats
                : data.availableSeats
          });

          const { price, ...fields } = data;
          return transaction.ticketCategory.update({
            where: { id },
            data: {
              ...fields,
              ...(price !== undefined ? { price: new Prisma.Decimal(price) } : {})
            }
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        return null;
      }
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.client.ticketCategory.delete({ where: { id } });
      return true;
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        return false;
      }
      throw error;
    }
  }
}
