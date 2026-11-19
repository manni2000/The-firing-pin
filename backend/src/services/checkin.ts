import mongoose from "mongoose";
import { Ticket, Booking, Audit, User } from "../models.js";
import { ApiError, today } from "./core.js";

export async function addAttendanceHistory(records: {
  _id: unknown;
  checkInStatus?: string;
  checkedInAt?: unknown;
  checkedInBy?: unknown;
  playedBy?: unknown;
}[]) {
  const legacy = records.filter(record => record.checkInStatus === "checked_in" && !record.checkedInAt);
  if (legacy.length) {
    const tickets = await Ticket.find({ bookingId: { $in: legacy.map(record => record._id) }, checkedIn: true })
      .select("bookingId checkedInAt checkedInBy").lean();
    const byBooking = new Map(tickets.map(ticket => [String(ticket.bookingId), ticket]));
    for (const record of legacy) {
      const ticket = byBooking.get(String(record._id));
      if (ticket) Object.assign(record, { checkedInAt: ticket.checkedInAt, checkedInBy: ticket.checkedInBy });
    }
  }
  const staffIds = [...new Set(records.flatMap(record => [record.checkedInBy, record.playedBy].filter(Boolean).map(String)))];
  const staff = staffIds.length ? await User.find({ _id: { $in: staffIds } }).select("fullName").lean() : [];
  const names = new Map(staff.map(person => [String(person._id), person.fullName]));
  for (const record of records) {
    Object.assign(record, {
      checkedInByName: names.get(String(record.checkedInBy)),
      playedByName: names.get(String(record.playedBy)),
    });
  }
}

export async function checkIn(bookingId: string, staffId: string) {
  return mongoose.connection.transaction(async (session) => {
    const checkedInAt = new Date();
    const attendance = { checkedInAt, checkedInBy: staffId };
    const ticket = await Ticket.findOneAndUpdate(
      { bookingId, checkedIn: false },
      {
        $set: {
          checkedIn: true,
          ...attendance,
        },
      },
      { session, new: true },
    );
    if (!ticket)
      throw new ApiError(409, "We couldn’t verify this ticket. Look up the booking to see whether the guest has already checked in.");
    const booking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        date: today(),
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        checkInStatus: { $in: ["pending", null] },
      },
      { $set: { checkInStatus: "checked_in", ...attendance } },
      { session, new: true },
    );
    if (!booking) throw new ApiError(409, "Check-in is available for confirmed, paid bookings on the scheduled day. Look up the booking for details.");
    await Audit.create(
      [{ adminId: staffId, action: "check-in", resourceType: "bookings", resourceId: booking.id,
        after: { checkInStatus: "checked_in", checkedInAt, ticketId: ticket.id, method: "booking" } }],
      { session },
    );
    return booking;
  });
}

export async function markPlayed(bookingId: string, staffId: string) {
  return mongoose.connection.transaction(async (session) => {
    const playedAt = new Date();
    const booking = await Booking.findOneAndUpdate(
      { _id: bookingId, bookingStatus: "confirmed", checkInStatus: "checked_in" },
      { $set: { checkInStatus: "played", playedAt, playedBy: staffId } },
      { session, new: true },
    );
    if (!booking) throw new ApiError(409, "Only checked-in bookings can be marked as played");
    if (!booking.get("checkedInAt")) {
      const ticket = await Ticket.findOne({ bookingId, checkedIn: true }).session(session);
      if (ticket) {
        booking.set({ checkedInAt: ticket.get("checkedInAt"), checkedInBy: ticket.get("checkedInBy") });
        await booking.save({ session });
      }
    }
    await Audit.create(
      [{ adminId: staffId, action: "mark-played", resourceType: "bookings", resourceId: bookingId,
        before: { checkInStatus: "checked_in" }, after: { checkInStatus: "played", playedAt } }],
      { session },
    );
    return booking;
  });
}
