"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Clock,
  ArrowRight,
  ShieldCheck,
  Minus,
  Plus,
} from "lucide-react";
import { useBookingAvailability } from "@/lib/booking-availability";
import { useBooking } from "@/store/booking";
import { api, time, dateLabel, ApiError } from "@/lib/api";
import { Button } from "./ui/button";
import { resolveSession } from "@/lib/session-selection";
import { useCurrentUser } from "@/lib/auth";
import { authDestination } from "./booking-access";
import { calendarOptions, currentBookingMonth } from "@/lib/availability";
export function BookingDialog() {
  const b = useBooking();
  const availability = useBookingAvailability();
  const router = useRouter();
  const client = useQueryClient();
  const auth = useCurrentUser();
  const signedIn = !!auth.data?.fullName;
  useEffect(() => {
    if (b.open && !auth.isPending && !signedIn) {
      b.hide();
      const unavailable =
        auth.isError &&
        !(auth.error instanceof ApiError && auth.error.status === 401);
      router.push(unavailable ? "/booking" : authDestination("/booking", true));
    }
  }, [
    b.open,
    auth.isPending,
    auth.isError,
    auth.error,
    signedIn,
    b.hide,
    router,
  ]);
  const [selectionNotice, setSelectionNotice] = useState("");
  const [month, setMonth] = useState(currentBookingMonth);
  useEffect(() => {
    if (!b.open) return;
    setSelectionNotice("");
    let currentMonth = currentBookingMonth();
    setMonth(currentMonth);
    const syncMonth = () => {
      const nextMonth = currentBookingMonth();
      if (nextMonth !== currentMonth) {
        currentMonth = nextMonth;
        setMonth(nextMonth);
      }
    };
    const timer = window.setInterval(syncMonth, 30000);
    window.addEventListener("focus", syncMonth);
    document.addEventListener("visibilitychange", syncMonth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", syncMonth);
      document.removeEventListener("visibilitychange", syncMonth);
    };
  }, [b.open]);
  const calendar = useQuery({
    ...calendarOptions(month),
    enabled: b.open && signedIn,
  });
  const slots = useQuery({
    queryKey: ["slots", b.date],
    queryFn: ({ signal }) => api<any[]>("/availability/slots?date=" + b.date, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    }),
    retry: false,
    enabled: b.open && signedIn && !!b.date,
    refetchInterval: 15000,
    refetchOnMount: "always",
  });
  const selectedSlot = resolveSession(b.slot, slots.data);
  useEffect(() => {
    if (!b.open || !b.slot || !slots.isSuccess || slots.isFetching) return;
    if (selectedSlot) {
      if (
        selectedSlot._id !== b.slot._id ||
        selectedSlot.remaining !== b.slot.remaining ||
        selectedSlot.start !== b.slot.start ||
        selectedSlot.end !== b.slot.end
      )
        b.setSlot(selectedSlot);
      setSelectionNotice("");
    } else {
      b.setSlot(null);
      setSelectionNotice(
        "That saved session has expired or its schedule has changed. Please select an available time. Your date and activities are still saved.",
      );
    }
  }, [
    b.open,
    b.slot,
    b.setSlot,
    selectedSlot,
    slots.isSuccess,
    slots.isFetching,
  ]);
  const insufficientCapacity =
    !!selectedSlot && selectedSlot.remaining < b.participants;
  const canProceed =
    !availability.disabled &&
    !availability.dateClosed(b.date) &&
    slots.isSuccess &&
    !slots.isFetching &&
    !!selectedSlot &&
    !insufficientCapacity;
  const first = new Date(month + "-01T12:00:00");
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const move = (n: number) => {
    const d = new Date(first);
    d.setMonth(d.getMonth() + n);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const preloadMonth = (n: number) => {
    const date = new Date(first);
    date.setMonth(date.getMonth() + n);
    void client.prefetchQuery(calendarOptions(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`));
  };
  return (
    <Dialog.Root
      open={b.open && signedIn}
      onOpenChange={(v) => (v ? b.show() : b.hide())}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="booking-dialog">
          <div className="dialog-heading">
            <div>
              <span className="eyebrow">YOUR EXPERIENCE STARTS HERE</span>
              <Dialog.Title>Make time for a little adrenaline.</Dialog.Title>
              <Dialog.Description>
                Choose your date and session. All times are in IST.
              </Dialog.Description>
            </div>
            <Dialog.Close className="icon-button" aria-label="Close booking">
              <X />
            </Dialog.Close>
          </div>
          {availability.closed && <p className="notice" role="status">{availability.unavailableLabel}. Please check back later.</p>}
          <div className="booking-grid">
            <div className="calendar">
              <div className="month-title">
                <h3>
                  {first.toLocaleDateString("en-IN", {
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
                <div>
                  <button
                    className="icon-button"
                    onClick={() => move(-1)}
                    onMouseEnter={() => preloadMonth(-1)}
                    onFocus={() => preloadMonth(-1)}
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => move(1)}
                    onMouseEnter={() => preloadMonth(1)}
                    onFocus={() => preloadMonth(1)}
                    aria-label="Next month"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
              <div className="calendar-grid">
                {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
                  <span className="weekday" key={d}>
                    {d}
                  </span>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <span key={"blank" + i} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const date = month + "-" + String(i + 1).padStart(2, "0");
                  const entry = calendar.data?.find((d) => d.date === date);
                  return (
                    <button
                      className={
                        "calendar-day " + (date === b.date ? "selected" : "")
                      }
                      disabled={availability.disabled || availability.dateClosed(date) || !entry?.available}
                      aria-pressed={date === b.date}
                      aria-label={`${dateLabel(date)}${!entry?.available ? ', unavailable' : ''}`}
                      key={date}
                      onClick={() => {
                        b.setDate(date);
                        setSelectionNotice("");
                      }}
                    >
                      <span>{i + 1}</span>
                    </button>
                  );
                })}
              </div>
              {calendar.isLoading && (
                <p className="muted" role="status">Checking live availability…</p>
              )}
              {calendar.isError && (
                <div className="notice error">
                  We couldn’t load availability. Please try again.{" "}
                  <button onClick={() => calendar.refetch()}>Try again</button>
                </div>
              )}
              <p className="calendar-note">
                <span /> Available <span className="grey-dot" /> Unavailable
              </p>
            </div>
            <div className="slot-panel">
              <h3>
                <Clock size={17} /> Choose a session
              </h3>
              <p className="muted">
                {b.date
                  ? dateLabel(b.date)
                  : "Select a date to see available sessions."}
              </p>
              <div className="slot-list">
                {slots.isLoading ? (
                  <p>Checking sessions…</p>
                ) : (
                  slots.data?.map((s) => (
                    <button
                      key={s._id}
                      disabled={availability.disabled || availability.dateClosed(b.date) || s.remaining < b.participants}
                      className={
                        "slot " +
                        (selectedSlot?._id === s._id ? "selected" : "")
                      }
                      onClick={() => {
                        b.setSlot(s);
                        setSelectionNotice("");
                      }}
                    >
                      {time(s.start)} – {time(s.end)} IST
                      {s.remaining <= 0 && <small>Fully booked</small>}
                    </button>
                  ))
                )}
              </div>
              {b.date && slots.data?.length === 0 && (
                <p>No sessions available for this date.</p>
              )}
              {slots.isError && (
                <p className="error" role="alert">
                  Unable to load sessions.{" "}
                  <button onClick={() => slots.refetch()}>Try again</button>
                </p>
              )}
              <div className="participant-control">
                <span>Participants</span>
                <div className="stepper">
                  <button
                    disabled={b.participants <= 1}
                    onClick={() => b.setParticipants(b.participants - 1)}
                    aria-label="Fewer participants"
                  >
                    <Minus size={14} />
                  </button>
                  <b>{b.participants}</b>
                  <button
                    disabled={b.participants >= 20}
                    onClick={() => b.setParticipants(b.participants + 1)}
                    aria-label="More participants"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              {insufficientCapacity && (
                <p className="error small" role="status">
                  Your selected session cannot accommodate this group.
                  Choose another session or reduce the participant count.
                  Your date and activities have been kept.
                </p>
              )}
              {selectionNotice && (
                <p className="small muted" role="status">
                  {selectionNotice}
                </p>
              )}
              <p className="session-safety-note">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Your session includes an instructor-led safety briefing.</span>
              </p>
            </div>
          </div>
          <div className="dialog-bottom">
            <div>
              <span className="eyebrow">THE FIRING PIN</span>
              <p>
                {b.slot
                  ? `${dateLabel(b.date)} · ${time(b.slot.start)}`
                  : "Choose your date. Find your focus."}
              </p>
            </div>
            <Button
              disabled={!canProceed}
              onClick={() => {
                if (!canProceed) return;
                b.setSlot(selectedSlot);
                b.hide();
                router.push("/booking");
              }}
            >
              Choose activities <ArrowRight size={17} />
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
