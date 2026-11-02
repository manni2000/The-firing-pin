import { queryOptions } from "@tanstack/react-query";
import { api } from "./api";

export function currentBookingMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit",
  }).formatToParts(now);
  return `${parts.find(part => part.type === "year")!.value}-${parts.find(part => part.type === "month")!.value}`;
}

export function calendarOptions(month: string) {
  return queryOptions({
    queryKey: ["calendar", month],
    queryFn: ({ signal }) => api<Array<{ date: string; available: boolean; startingPrice: number | null }>>(
      "/availability/calendar?month=" + month,
      { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) },
    ),
    staleTime: 30000,
    gcTime: 300000,
    retry: false,
  });
}
