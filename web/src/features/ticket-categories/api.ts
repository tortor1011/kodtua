import {
  ticketCategoryListDataSchema,
  ticketCategoryResponseSchema,
  type TicketCategoryListQuery
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function listTicketCategories(
  concertId: string,
  query: TicketCategoryListQuery = {}
) {
  return apiClient.get(
    `/api/concerts/${encodeURIComponent(concertId)}/ticket-categories`,
    { query, dataSchema: ticketCategoryListDataSchema }
  );
}

export function getTicketCategory(id: string) {
  return apiClient.get(`/api/ticket-categories/${encodeURIComponent(id)}`, {
    dataSchema: ticketCategoryResponseSchema
  });
}
