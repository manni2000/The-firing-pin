export const SESSION_HOURS = [[11, 14], [15, 18], [18, 20]] as const;

type CalendarSettings = {
  bookingEnabled?: boolean;
  bookingComingSoon?: boolean;
  horizon: number; cutoffMinutes: number; capacity: number; bookingLimit?: number;
  blockedDates: string[]; closedWeekdays: number[];
};
type CalendarSlot = {
  _id: unknown; date: string; start: Date; end: Date; reserved: number;
  reservedBookings?: number; blocked?: boolean;
};
type ExpiredHold = { slotId: unknown; participantCount: number; bookingCapacityCounted?: boolean };

// A read-only monthly preview; slotsFor still releases holds and verifies the chosen date.
export function buildCalendar(month: string, settings: CalendarSettings, slots: CalendarSlot[], expired: ExpiredHold[], startingPrice: number | null, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const horizon = new Date(today + "T00:00:00+05:30");
  horizon.setUTCDate(horizon.getUTCDate() + settings.horizon);
  const released = new Map<string, { participants: number; bookings: number }>();
  for (const hold of expired) {
    const key = String(hold.slotId);
    const totals = released.get(key) ?? { participants: 0, bookings: 0 };
    totals.participants += hold.participantCount;
    totals.bookings += hold.bookingCapacityCounted ? 1 : 0;
    released.set(key, totals);
  }
  const byDate = new Map<string, CalendarSlot[]>();
  for (const slot of slots) {
    const totals = released.get(String(slot._id));
    const effective = { ...slot, reserved: Math.max(0, slot.reserved - (totals?.participants ?? 0)), reservedBookings: Math.max(0, (slot.reservedBookings ?? 0) - (totals?.bookings ?? 0)) };
    byDate.set(slot.date, [...(byDate.get(slot.date) ?? []), effective]);
  }
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  return Array.from({ length: days }, (_, index) => {
    const date = `${month}-${String(index + 1).padStart(2, "0")}`;
    const day = new Date(date + "T00:00:00+05:30");
    const closed = settings.bookingComingSoon === true || settings.bookingEnabled === false || date < today || day > horizon || settings.blockedDates.includes(date) || settings.closedWeekdays.includes(new Date(date + "T12:00:00+05:30").getUTCDay());
    const dailySlots = byDate.get(date) ?? [];
    const available = !closed && SESSION_HOURS.some(([startHour, endHour]) => {
      const start = new Date(`${date}T${startHour}:00:00+05:30`);
      const end = new Date(`${date}T${endHour}:00:00+05:30`);
      if (start.getTime() < now.getTime() + settings.cutoffMinutes * 60000) return false;
      const slot = dailySlots.find(s => s.start.getTime() === start.getTime());
      if (slot?.blocked || (slot && slot.reserved >= settings.capacity)) return false;
      if (settings.bookingLimit && (slot?.reservedBookings ?? 0) >= settings.bookingLimit) return false;
      if (slot?.reserved && slot.end.getTime() !== end.getTime()) return false;
      return !dailySlots.some(other => other !== slot && other.reserved > 0 && other.start < end && other.end > start);
    });
    return { date, available, startingPrice };
  });
}
