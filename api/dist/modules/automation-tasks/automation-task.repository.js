import { getPrismaClient, Prisma } from "@concert/database";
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
};
const orderByField = {
    createdAt: "createdAt",
    updatedAt: "updatedAt",
    scheduledAt: "scheduledAt",
    name: "name"
};
export class AutomationTaskRepository {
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
    async ticketCategoryBelongsToConcert(ticketCategoryId, concertId) {
        const category = await this.client.ticketCategory.findFirst({
            where: { id: ticketCategoryId, concertId },
            select: { id: true }
        });
        return category !== null;
    }
    async list(query) {
        const prisma = this.client;
        const where = {
            ...(query.concertId ? { concertId: query.concertId } : {}),
            ...(query.status ? { status: query.status } : {}),
            ...(query.search
                ? { name: { contains: query.search, mode: "insensitive" } }
                : {})
        };
        const [tasks, total] = await prisma.$transaction([
            prisma.automationTask.findMany({
                where,
                include: taskDetailsInclude,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: { [orderByField[query.sortBy]]: query.sortOrder }
            }),
            prisma.automationTask.count({ where })
        ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
        return { tasks, total };
    }
    findById(id) {
        return this.client.automationTask.findUnique({
            where: { id },
            include: taskDetailsInclude
        });
    }
    create(data, scheduledAt, status) {
        const taskData = {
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
    async update(id, expectedStatus, data, scheduledAt, status) {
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
    async transition(id, currentState, requestedTargetState) {
        const result = await this.client.automationTask.updateMany({
            where: { id, status: currentState },
            data: { status: requestedTargetState }
        });
        return result.count === 1;
    }
    async delete(id) {
        return this.client.$transaction(async (transaction) => {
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
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    }
}
//# sourceMappingURL=automation-task.repository.js.map