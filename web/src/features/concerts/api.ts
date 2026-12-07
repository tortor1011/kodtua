import {
  concertListDataSchema,
  concertResponseSchema,
  type ConcertListQuery
} from "@concert/shared";
import { apiClient } from "../../lib/api";

export function listConcerts(
  query: ConcertListQuery = {},
  signal?: AbortSignal
) {
  return apiClient.get("/api/concerts", {
    query,
    signal,
    dataSchema: concertListDataSchema
  });
}

export function getConcert(id: string) {
  return apiClient.get(`/api/concerts/${encodeURIComponent(id)}`, {
    dataSchema: concertResponseSchema
  });
}
