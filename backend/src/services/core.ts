import { activityOffer, allowsPlayersUnder12 } from "./activity-offers.js";
import nodemailer from "nodemailer";
import crypto from "node:crypto";
import mongoose from "mongoose";
import {
  Activity,
  Booking,
  Notification,
  Venue,
  Settings,
  Slot,
  Ticket,
  Payment,
  WebhookEvent,
  Audit,
  User,
} from "../models.js";
import { env } from "../config.js";
import { confirmationEmail } from "./confirmation-email.js";
import { buildCalendar, SESSION_HOURS } from "./calendar.js";
import { calculateTotal } from "./pricing.js";
export { calculateTotal } from "./pricing.js";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "REQUEST_FAILED",
  ) {
    super(message);
  }
}
export const hash = (s: string) =>
  crypto.createHash("sha256").update(s).digest("hex");
export const token = () => crypto.randomBytes(32).toString("hex");
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const settings = async () => {
  const s = await Settings.findOne();
  if (!s) throw new ApiError(503, "Venue configuration is not available");
  return s;
};
export async function assertBookingOpen(date: string) {
  const s = await settings();
  if (s.get("bookingComingSoon") === true)
    throw new ApiError(409, "Booking Coming Soon. Please check back later.");
  if (s.get("bookingEnabled") === false)
    throw new ApiError(409, "Bookings are currently closed. Please check back later.");
  if (s.get("blockedDates").includes(date) || s.get("closedWeekdays").includes(new Date(date + "T12:00:00+05:30").getUTCDay()))
    throw new ApiError(409, "Bookings are closed for this date. Please choose another day.");
}
export async function slotsFor(date: string) {
  const s = await settings();
  const day = new Date(date + "T00:00:00+05:30");
  const horizon = new Date(today() + "T00:00:00+05:30");
  horizon.setDate(horizon.getDate() + s.get("horizon"));
  if (
    s.get("bookingComingSoon") === true ||
    s.get("bookingEnabled") === false ||
    date < today() ||
    day > horizon ||
    s.get("blockedDates").includes(date) ||
    s
      .get("closedWeekdays")
      .includes(new Date(date + "T12:00:00+05:30").getUTCDay())
  )
    return [];
  // Availability must release abandoned holds even when no new booking is submitted.
  await expireHolds(date);
  const out = [];
  for (const [startHour, endHour] of SESSION_HOURS) {
    const min = startHour * 60;
    const start = new Date(
      date +
        `T${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00+05:30`,
    );
    if (start.getTime() < Date.now() + s.get("cutoffMinutes") * 60000) continue;
    const expectedEnd = new Date(start.getTime() + (endHour - startHour) * 3600000);
    const slot = await Slot.findOneAndUpdate(
      { date, start },
      {
        $setOnInsert: {
          date,
          start,
          end: expectedEnd,
          capacity: s.get("capacity"),
          reserved: 0,
        },
      },
      { upsert: true, new: true },
    );
    // Empty historical slots can adopt the new session length without changing existing tickets.
    if (!slot.get("reserved") && slot.get("end").getTime() !== expectedEnd.getTime()) {
      await Slot.updateOne({ _id: slot._id, reserved: 0 }, { $set: { end: expectedEnd } });
      slot.set("end", expectedEnd);
    }
    // Existing tickets keep their original times; don't sell a conflicting new session.
    if (slot.get("end").getTime() !== expectedEnd.getTime()) continue;
    const conflictingReservation = await Slot.exists({
      _id: { $ne: slot._id }, date, reserved: { $gt: 0 },
      start: { $lt: expectedEnd }, end: { $gt: start },
    });
    const bookingLimit = s.get("bookingLimit") || 0;
    const remainingBookings = bookingLimit ? Math.max(0, bookingLimit - (slot.get("reservedBookings") || 0)) : undefined;
    out.push({
      ...slot.toObject(),
      slotNumber: startHour === 11 ? 1 : startHour === 15 ? 2 : 3,
      remaining: slot.get("blocked") || conflictingReservation || remainingBookings === 0
        ? 0
        : Math.max(0, s.get("capacity") - slot.get("reserved")),
      capacity: s.get("capacity"),
      remainingBookings,
    });
  }
  return out;
}
export async function calendarFor(month: string) {
  const range = { $gte: month + "-01", $lte: month + "-31" };
  const now = new Date();
  const [configuration, slots, expired, activeActivities] = await Promise.all([
    settings(),
    Slot.find({ date: range }).select("date start end reserved reservedBookings blocked").lean(),
    Booking.find({ date: range, bookingStatus: "hold", holdExpiresAt: { $lte: now } }).select("slotId participantCount bookingCapacityCounted").lean(),
    Activity.find({ isActive: true }).select("slug basePrice"),
  ]);
  const prices = activeActivities.map(a => activityOffer(a.get("slug"))?.basePrice ?? a.get("basePrice"));
  return buildCalendar(month, configuration.toObject() as any, slots as any, expired as any, prices.length ? Math.min(...prices) : null, now);
}
export async function quote(
  items: Array<{ activityId: string; quantity: number }>,
  date: string,
  participants: number,
) {
  const s = await settings();
  if (new Set(items.map((i) => i.activityId)).size !== items.length)
    throw new ApiError(400, "Duplicate activities");
  const weekend = [0, 6].includes(
    new Date(date + "T12:00:00+05:30").getUTCDay(),
  );
  const activities = [];
  let requiresMinimumAgeConfirmation = false;
  for (const i of items) {
    const a = await Activity.findOne({ _id: i.activityId, isActive: true });
    if (!a) throw new ApiError(409, "Activity is unavailable");
    const slug = a.get("slug");
    const offer = activityOffer(slug);
    requiresMinimumAgeConfirmation ||= !allowsPlayersUnder12(slug);
    if (i.quantity > a.get("equipmentCapacity"))
      throw new ApiError(
        409,
        "The selected activity quantity exceeds available equipment. Reduce its quantity or choose another session.",
      );
    activities.push({
      activityId: a.id,
      name: offer?.name ?? a.get("name"),
      price: offer?.basePrice ?? (weekend
        ? (a.get("weekendPrice") ?? a.get("basePrice"))
        : a.get("basePrice")),
      quantity: i.quantity,
      equipmentCapacity: a.get("equipmentCapacity"),
    });
  }
  return {
    activities,
    requiresMinimumAgeConfirmation,
    ...calculateTotal(activities, s.get("taxRate"), s.get("serviceCharge")),
    currency: "INR",
  };
}
export async function expireHolds(date?: string) {
  // Drain in bounded batches so more than 100 stale holds cannot hide capacity.
  while (true) {
    const stale = await Booking.find({
      bookingStatus: "hold",
      holdExpiresAt: { $lte: new Date() },
      ...(date ? { date } : {}),
    }).limit(100);
    if (!stale.length) return;
    for (const b of stale)
      await mongoose.connection.transaction(async (session) => {
        const changed = await Booking.findOneAndUpdate(
          { _id: b.id, bookingStatus: "hold", holdExpiresAt: { $lte: new Date() } },
          { $set: { bookingStatus: "expired" } },
          { new: true, session },
        );
        if (changed) await release(changed, session);
      });
  }
}
async function release(b: any, session: mongoose.ClientSession) {
  const inc: Record<string, number> = { reserved: -b.get("participantCount") };
  if (b.get("bookingCapacityCounted")) inc.reservedBookings = -1;
  for (const a of b.get("activities"))
    inc[`equipment.${a.activityId}`] = -a.quantity;
  await Slot.updateOne({ _id: b.get("slotId") }, { $inc: inc }, { session });
}
export async function createHold(input: any, userId?: string, manual?: { adminId: string; paymentReference: string }) {
  await expireHolds();
  const s = await settings();
  if (!s.get("guestCheckout") && !userId && !manual)
    throw new ApiError(401, "Sign in to book");
  const existing = await Booking.findOne({ requestKey: input.requestKey });
  if (existing)
    throw new ApiError(409, "This request has already been submitted");
  const selected = await Slot.findById(input.slotId);
  if (!selected) throw new ApiError(404, "Slot not found");
  await assertBookingOpen(selected.get("date"));
  const available = await slotsFor(selected.get("date"));
  if (!available.some((i) => String(i._id) === input.slotId && i.remaining >= input.participantCount))
    throw new ApiError(409, "Session is no longer available");
  const q = await quote(
    input.activities,
    selected.get("date"),
    input.participantCount,
  );
  if (manual && input.expectedTotal !== q.totalAmount) throw new ApiError(409, 'Prices have changed. Refresh your quote before saving.');
  if (!manual && q.requiresMinimumAgeConfirmation && input.confirmsMinimumAge !== true) {
    throw new ApiError(400, "Players under 12 can book Gel Blaster online. Every player must be at least 12 for an online booking that includes other activities.");
  }
  const access = token();
  if (manual && input.guestDetails.email) {
    const customer = await User.findOne({ email: input.guestDetails.email.toLowerCase(), role: 'customer', isActive: true });
    userId = customer?.id;
  }
  let booking: any;
  // Each retry creates fresh documents; use the driver transaction so an abort
  // does not try to reset strict embedded activity documents in Mongoose.
  await mongoose.connection.getClient().withSession(async session => session.withTransaction(async () => {
    const inc: Record<string, number> = { reserved: input.participantCount, reservedBookings: 1 };
    const expr: any[] = [
      {
        $lte: [
          { $add: ["$reserved", input.participantCount] },
          s.get("capacity"),
        ],
      },
    ];
    if (s.get("bookingLimit")) expr.push({ $lt: [{ $ifNull: ["$reservedBookings", 0] }, s.get("bookingLimit")] });
    for (const a of q.activities) {
      inc[`equipment.${a.activityId}`] = a.quantity;
      expr.push({
        $lte: [
          {
            $add: [{ $ifNull: [`$equipment.${a.activityId}`, 0] }, a.quantity],
          },
          a.equipmentCapacity,
        ],
      });
    }
    const slot = await Slot.findOneAndUpdate(
      {
        _id: input.slotId,
        blocked: false,
        start: { $gt: new Date(Date.now() + s.get("cutoffMinutes") * 60000) },
        $expr: { $and: expr },
      },
      { $inc: inc },
      { new: true, session },
    );
    if (!slot)
      throw new ApiError(
        409,
        "This session just filled up. Please choose another.",
        "CAPACITY_EXCEEDED",
      );
    [booking] = await Booking.create(
      [
        {
          bookingNumber:
            "TFP-" + crypto.randomBytes(6).toString("hex").toUpperCase(),
          userId,
          guestDetails: input.guestDetails,
          slotId: slot.id,
          date: slot.get("date"),
          participantCount: input.participantCount,
          bookingCapacityCounted: true,
          activities: q.activities.map(({ equipmentCapacity, ...a }) => a),
          subtotal: q.subtotal,
          discount: q.discount,
          tax: q.tax,
          serviceCharge: q.serviceCharge,
          totalAmount: q.totalAmount,
          holdExpiresAt: new Date(Date.now() + s.get("holdMinutes") * 60000),
          accessHash: hash(access),
          requestKey: input.requestKey,
          instructions: input.instructions,
          termsVersion: "2026-11-01",
          confirmsMinimumAge: !manual && q.requiresMinimumAgeConfirmation ? true : undefined,
          marketingConsent: input.marketingConsent,
        },
      ],
      { session },
    );
    if (manual) {
      booking.set({ bookingStatus: 'confirmed', paymentStatus: 'paid', confirmedAt: new Date() });
      await booking.save({ session });
      await Payment.create([{
        bookingId: booking.id, provider: 'offline', amount: q.totalAmount * 100,
        providerPaymentId: `offline:${manual.paymentReference}`, status: 'paid', verifiedAt: new Date(),
      }], { session });
      await Ticket.create([{ bookingId: booking.id, verificationTokenHash: hash(ticketToken(booking.id)) }], { session });
      if (booking.get('guestDetails.email')) await Notification.create([{ bookingId: booking.id, kind: 'confirmation' }], { session });
      await Audit.create([{
        adminId: manual.adminId, action: 'create-manual-booking', resourceType: 'bookings', resourceId: booking.id,
        after: { bookingNumber: booking.get('bookingNumber'), totalAmount: q.totalAmount, paymentReference: manual.paymentReference },
      }], { session });
    }
  }));
  return { booking: booking.toObject(), accessToken: access };
}
export function ticketToken(id: string) {
  return crypto
    .createHmac("sha256", env.JWT_REFRESH_SECRET)
    .update("ticket:" + id)
    .digest("hex");
}
export async function confirmPayment(
  orderId: string,
  paymentId: string,
  eventId: string,
) {
  let booking: any;
  await mongoose.connection.transaction(async (session) => {
    if (await WebhookEvent.exists({ eventId }).session(session)) return;
    const p = await Payment.findOne({ providerOrderId: orderId }).session(
      session,
    );
    if (!p) throw new ApiError(404, "Payment order not found");
    booking = await Booking.findById(p.get("bookingId")).session(session);
    if (!booking) throw new ApiError(404, "Booking not found");
    if (p.get("status") === "paid") return;
    // Late payments are recorded for reconciliation, never silently overbooked.
    if (
      booking.get("bookingStatus") !== "hold" ||
      booking.get("holdExpiresAt") < new Date()
    ) {
      if (booking.get("bookingStatus") === "hold")
        await release(booking, session);
      booking.set({ bookingStatus: "payment_review", paymentStatus: "paid" });
      p.set({
        status: "review",
        providerPaymentId: paymentId,
        verifiedAt: new Date(),
      });
    } else {
      booking.set({
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        confirmedAt: new Date(),
      });
      p.set({
        status: "paid",
        providerPaymentId: paymentId,
        verifiedAt: new Date(),
      });
      await Ticket.updateOne(
        { bookingId: booking.id },
        {
          $setOnInsert: {
            bookingId: booking.id,
            verificationTokenHash: hash(ticketToken(booking.id)),
          },
        },
        { upsert: true, session },
      );
      if (booking.get("guestDetails.email")) await Notification.create([{ bookingId: booking.id, kind: "confirmation" }], { session });
    }
    await booking.save({ session });
    await p.save({ session });
    await WebhookEvent.create(
      [{ eventId, provider: p.get("provider"), processedAt: new Date() }],
      { session },
    );
  });
  return booking;
}

export async function sendNotifications() {
  if (!env.SMTP_HOST) return;
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
  });
  for (const n of await Notification.find({ status: "pending" }).limit(10)) {
    try {
      const b = await Booking.findById(n.get("bookingId"));
      if (!b || b.get("bookingStatus") !== "confirmed" || b.get("paymentStatus") !== "paid") {
        n.set({ status: "failed", error: "Booking is not confirmed and paid" });
        await n.save();
        continue;
      }
      const slot = await Slot.findById(b.get("slotId"));
      const payment = await Payment.findOne({ bookingId: b.id });
      if (!slot || !payment) throw new Error("Missing session or payment details");
      const v = await Venue.findOne();
      const message = confirmationEmail({
        booking: b.toObject() as any,
        slot: slot.toObject() as any,
        payment: payment.toObject() as any,
        venue: v?.toObject() ?? {},
        frontendUrl: env.FRONTEND_URL,
      });
      await transport.sendMail({
        from: env.EMAIL_FROM, to: b.get("guestDetails.email"),
        ...message,
      });
      n.set("status", "sent");
    } catch (e) {
      n.set({ status: "failed", error: e instanceof Error ? e.message : "Mail delivery failed" });
    }
    await n.save();
  }
}
