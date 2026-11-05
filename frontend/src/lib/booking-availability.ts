"use client";
import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api } from "./api";
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function useBookingAvailability() {
  // A layout can fill the shared query cache before a streamed page hydrates.
  // Match the server's pending state on that page's first client render.
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const query = useQuery({
    queryKey: ["config"],
    queryFn: () => api<{ bookingEnabled: boolean; bookingComingSoon?: boolean; closedWeekdays: number[]; paymentEnabled: boolean }>("/config"),
    refetchInterval: 15000,
    staleTime: 0,
  });
  const data = hydrated ? query.data : undefined;
  const comingSoon = data?.bookingComingSoon === true;
  const closed = comingSoon || data?.bookingEnabled === false || data?.closedWeekdays?.length === 7;
  return { ...query, comingSoon, unavailableLabel: comingSoon ? "Booking Coming Soon" : "Bookings closed", closed, disabled: !data || closed, dateClosed: (date: string) => closed || (!!date && !!data?.closedWeekdays?.includes(new Date(date + "T12:00:00+05:30").getUTCDay())) };
}
