"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
export function useBookingAvailability() {
  const query = useQuery({
    queryKey: ["config"],
    queryFn: () => api<{ bookingEnabled: boolean; bookingComingSoon?: boolean; closedWeekdays: number[]; paymentEnabled: boolean }>("/config"),
    refetchInterval: 15000,
    staleTime: 0,
  });
  const comingSoon = query.data?.bookingComingSoon === true;
  const closed = comingSoon || query.data?.bookingEnabled === false || query.data?.closedWeekdays?.length === 7;
  return { ...query, comingSoon, unavailableLabel: comingSoon ? "Booking Coming Soon" : "Bookings closed", closed, disabled: !query.data || closed, dateClosed: (date: string) => closed || (!!date && !!query.data?.closedWeekdays?.includes(new Date(date + "T12:00:00+05:30").getUTCDay())) };
}
