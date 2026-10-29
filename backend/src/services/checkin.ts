import mongoose from "mongoose";
import { Ticket, Booking, Audit } from "../models.js";
import { hash, ApiError } from "./core.js";
export async function checkIn(token: string, staffId: string) {
  let ticket: any;
  await mongoose.connection.transaction(async (session) => {
    ticket = await Ticket.findOneAndUpdate(
      { verificationTokenHash: hash(token), checkedIn: false },
      {
        $set: {
          checkedIn: true,
          checkedInAt: new Date(),
          checkedInBy: staffId,
        },
      },
      { session, new: true },
    );
    if (!ticket)
      throw new ApiError(409, "Invalid ticket or already checked in");
    const booking = await Booking.findOneAndUpdate(
      {
        _id: ticket.get("bookingId"),
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        checkInStatus: "pending",
      },
      { $set: { checkInStatus: "checked_in" } },
      { session, new: true },
    );
    if (!booking) throw new ApiError(409, "Booking is not valid for check-in");
    await Audit.create(
      [{ adminId: staffId, action: "check-in", resourceId: ticket.id }],
      { session },
    );
  });
  return ticket;
}
