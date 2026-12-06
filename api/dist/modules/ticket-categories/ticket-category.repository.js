import { getPrismaClient, Prisma } from "@concert/database";
const orderByField = {
    name: "name",
    price: "price",
    createdAt: "createdAt",
    updatedAt: "updatedAt"
};
export class TicketCategoryRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    get client() {
        return this.prisma ?? getPrismaClient();
    }
    async concertExists(concertId) {
        const concert = await this.client.concert.findUnique({
            where: { id: concertId },
            select: { id: true }
        });
        return concert !== null;
    }
    async list(concertId, query) {
        const prisma = this.client;
        const where = { concertId };
        const [categories, total] = await prisma.$transaction([
            prisma.ticketCategory.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: {
                    [orderByField[query.sortBy]]: query.sortOrder
                }
            }),
            prisma.ticketCategory.count({ where })
        ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
        return { categories, total };
    }
    findById(id) {
        return this.client.ticketCategory.findUnique({ where: { id } });
    }
    create(concertId, data) {
        const { price, ...fields } = data;
        return this.client.ticketCategory.create({
            data: {
                ...fields,
                concertId,
                price: new Prisma.Decimal(price)
            }
        });
    }
    async update(id, data, validateFinalSeatCounts) {
        try {
            return await this.client.$transaction(async (transaction) => {
                const current = await transaction.ticketCategory.findUnique({
                    where: { id },
                    select: { totalSeats: true, availableSeats: true }
                });
                if (!current) {
                    return null;
                }
                validateFinalSeatCounts({
                    totalSeats: data.totalSeats === undefined
                        ? current.totalSeats
                        : data.totalSeats,
                    availableSeats: data.availableSeats === undefined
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
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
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
        try {
            await this.client.ticketCategory.delete({ where: { id } });
            return true;
        }
        catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2025") {
                return false;
            }
            throw error;
        }
    }
}
//# sourceMappingURL=ticket-category.repository.js.map