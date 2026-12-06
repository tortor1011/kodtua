import {
  getPrismaClient,
  Prisma,
  type Concert,
  type PrismaClient
} from "@concert/database";
import type {
  CreateConcertInput,
  ListConcertsQuery,
  UpdateConcertInput
} from "./concert.schema.js";

export interface ConcertListResult {
  concerts: Concert[];
  total: number;
}

export type DeleteConcertResult = "deleted" | "not_found" | "has_history";

export interface ConcertRepositoryPort {
  list(query: ListConcertsQuery): Promise<ConcertListResult>;
  findById(id: string): Promise<Concert | null>;
  create(data: CreateConcertInput): Promise<Concert>;
  update(id: string, data: UpdateConcertInput): Promise<Concert | null>;
  delete(id: string): Promise<DeleteConcertResult>;
}

const orderByField: Record<
  ListConcertsQuery["sortBy"],
  keyof Prisma.ConcertOrderByWithRelationInput
> = {
  createdAt: "createdAt",
  updatedAt: "updatedAt",
  name: "name",
  artist: "artist",
  saleStartsAt: "saleStartsAt",
  eventDate: "eventDate"
};

export class ConcertRepository implements ConcertRepositoryPort {
  constructor(private readonly prisma?: PrismaClient) {}

  private get client(): PrismaClient {
    return this.prisma ?? getPrismaClient();
  }

  async list(query: ListConcertsQuery): Promise<ConcertListResult> {
    const prisma = this.client;
    const where: Prisma.ConcertWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { artist: { contains: query.search, mode: "insensitive" } },
              { venue: { contains: query.search, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const [concerts, total] = await prisma.$transaction(
      [
        prisma.concert.findMany({
          where,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: {
            [orderByField[query.sortBy]]: query.sortOrder
          }
        }),
        prisma.concert.count({ where })
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    );

    return { concerts, total };
  }

  findById(id: string): Promise<Concert | null> {
    return this.client.concert.findUnique({ where: { id } });
  }

  create(data: CreateConcertInput): Promise<Concert> {
    return this.client.concert.create({ data });
  }

  async update(id: string, data: UpdateConcertInput): Promise<Concert | null> {
    try {
      return await this.client.concert.update({ where: { id }, data });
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

  async delete(id: string): Promise<DeleteConcertResult> {
    return this.client.$transaction(
      async (transaction) => {
        const concert = await transaction.concert.findUnique({
          where: { id },
          select: { id: true }
        });
        if (!concert) {
          return "not_found";
        }

        const protectedTask = await transaction.automationTask.findFirst({
          where: {
            concertId: id,
            OR: [
              {
                status: {
                  in: ["MONITORING", "AWAITING_USER", "COMPLETED", "FAILED"]
                }
              },
              { lastRunAt: { not: null } },
              { runs: { some: {} } }
            ]
          },
          select: { id: true }
        });
        if (protectedTask) {
          return "has_history";
        }

        await transaction.concert.delete({ where: { id } });
        return "deleted";
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  }
}
