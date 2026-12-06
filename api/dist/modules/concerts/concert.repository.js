import { getPrismaClient, Prisma } from "@concert/database";
const orderByField = {
    createdAt: "createdAt",
    updatedAt: "updatedAt",
    name: "name",
    artist: "artist",
    saleStartsAt: "saleStartsAt",
    eventDate: "eventDate"
};
export class ConcertRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    get client() {
        return this.prisma ?? getPrismaClient();
    }
    async list(query) {
        const prisma = this.client;
        const where = {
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
        const [concerts, total] = await prisma.$transaction([
            prisma.concert.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: {
                    [orderByField[query.sortBy]]: query.sortOrder
                }
            }),
            prisma.concert.count({ where })
        ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
        return { concerts, total };
    }
    findById(id) {
        return this.client.concert.findUnique({ where: { id } });
    }
    create(data) {
        return this.client.concert.create({ data });
    }
    async update(id, data) {
        try {
            return await this.client.concert.update({ where: { id }, data });
        }
        catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2025") {
                return null;
            }
            throw error;
        }
    }
    async delete(id) {
        return this.client.$transaction(async (transaction) => {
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
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    }
}
//# sourceMappingURL=concert.repository.js.map