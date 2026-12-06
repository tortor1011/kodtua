import { AutomationStatus, Prisma, type PrismaClient } from "@concert/database";
import type { CreateAutomationTaskInput, ListAutomationTasksQuery, UpdateAutomationTaskInput } from "./automation-task.schema.js";
declare const taskDetailsInclude: {
    concert: {
        select: {
            id: true;
            name: true;
            artist: true;
            venue: true;
            eventDate: true;
            saleStartsAt: true;
            status: true;
        };
    };
    ticketCategory: true;
};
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
    ticketCategoryBelongsToConcert(ticketCategoryId: string, concertId: string): Promise<boolean>;
    list(query: ListAutomationTasksQuery): Promise<AutomationTaskListResult>;
    findById(id: string): Promise<AutomationTaskDetails | null>;
    create(data: CreateAutomationTaskInput, scheduledAt: Date | null, status: AutomationStatus): Promise<AutomationTaskDetails>;
    update(id: string, expectedStatus: AutomationStatus, data: UpdateAutomationTaskInput, scheduledAt: Date | null | undefined, status: AutomationStatus): Promise<boolean>;
    transition(id: string, currentState: AutomationStatus, requestedTargetState: AutomationStatus): Promise<boolean>;
    delete(id: string): Promise<DeleteAutomationTaskResult>;
}
export declare class AutomationTaskRepository implements AutomationTaskRepositoryPort {
    private readonly prisma?;
    constructor(prisma?: PrismaClient | undefined);
    private get client();
    concertExists(concertId: string): Promise<boolean>;
    ticketCategoryBelongsToConcert(ticketCategoryId: string, concertId: string): Promise<boolean>;
    list(query: ListAutomationTasksQuery): Promise<AutomationTaskListResult>;
    findById(id: string): Promise<AutomationTaskDetails | null>;
    create(data: CreateAutomationTaskInput, scheduledAt: Date | null, status: AutomationStatus): Promise<AutomationTaskDetails>;
    update(id: string, expectedStatus: AutomationStatus, data: UpdateAutomationTaskInput, scheduledAt: Date | null | undefined, status: AutomationStatus): Promise<boolean>;
    transition(id: string, currentState: AutomationStatus, requestedTargetState: AutomationStatus): Promise<boolean>;
    delete(id: string): Promise<DeleteAutomationTaskResult>;
}
export {};
