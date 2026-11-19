import mongoose from "mongoose";
import {
  Booking,
  Slot,
  Refund,
  Payment,
  Audit,
  Notification,
} from "../models.js";
import { ApiError } from "./core.js";
import { provider } from "./payment.js";
export async function cancelBooking(id: string, adminId: string) {
  await mongoose.connection.transaction(async (session) => {
    const b = await Booking.findOneAndUpdate(
      { _id: id, bookingStatus: { $in: ["hold", "confirmed"] }, checkInStatus: { $nin: ["checked_in", "played"] } },
      { $set: { bookingStatus: "cancelled" } },
      { session, new: true },
    );
    if (!b) throw new ApiError(409, "Only active bookings can be cancelled");
    const inc: Record<string, number> = {
      reserved: -b.get("participantCount"),
    };
    if (b.get("bookingCapacityCounted")) inc.reservedBookings = -1;
    for (const a of b.get("activities"))
      inc[`equipment.${a.activityId}`] = -a.quantity;
    await Slot.updateOne({ _id: b.get("slotId") }, { $inc: inc }, { session });
    await Audit.create(
      [{ adminId, action: "cancel", resourceType: "bookings", resourceId: id }],
      { session },
    );
  });
}
export async function approveRefund(id: string, adminId: string, reference?: string) {
  const requested = await Refund.findOne({ _id: id, status: 'requested' });
  const offlinePayment = requested && await Payment.findOne({ bookingId: requested.get('bookingId'), provider: 'offline', status: 'paid' });
  if (offlinePayment) {
    if (!reference) throw new ApiError(400, 'Enter the receipt reference after returning funds to the customer.');
    if (requested!.get('amount') > offlinePayment.get('amount')) throw new ApiError(409, 'Refund exceeds captured amount');
    let completed: any;
    await mongoose.connection.transaction(async session => {
      completed = await Refund.findOneAndUpdate({ _id: id, status: 'requested' }, { $set: { status: 'refunded', processedBy: adminId, providerRefundId: `offline:${reference}` } }, { new: true, session });
      if (!completed) throw new ApiError(409, 'Refund already processed');
      await Payment.updateOne({ _id: offlinePayment.id, status: 'paid' }, { $set: { status: 'refunded' } }, { session });
      await Booking.updateOne({ _id: completed.get('bookingId') }, { $set: { paymentStatus: 'refunded' } }, { session });
      await Audit.create([{ adminId, action: 'record-offline-refund', resourceType: 'refunds', resourceId: id, after: { reference, amount: completed.get('amount') } }], { session });
    });
    return completed;
  }
  const gateway = provider();
  const refund = await Refund.findOneAndUpdate(
    { _id: id, status: "requested" },
    { $set: { status: "processing", processedBy: adminId } },
    { new: true },
  );
  if (!refund)
    throw new ApiError(409, "Refund already processed or not pending");
  const payment = await Payment.findOne({
    bookingId: refund.get("bookingId"),
    status: { $in: ["paid", "review"] },
  });
  if (!payment) {
    await Refund.updateOne({ _id: id }, { $set: { status: "requested" } });
    throw new ApiError(409, "No captured payment available for refund");
  }
  if (refund.get("amount") > payment.get("amount"))
    throw new ApiError(409, "Refund exceeds captured amount");
  // Keep uncertain provider outcomes in processing to prevent a duplicate financial operation.
  const result = await gateway.initiateRefund(
    payment.get("providerPaymentId"),
    refund.get("amount"),
  );
  refund.set({
    providerRefundId: result.id,
    status: result.status === "processed" ? "refunded" : "processing",
  });
  await refund.save();
  await Booking.updateOne(
    { _id: refund.get("bookingId") },
    {
      $set: {
        paymentStatus:
          result.status === "processed" ? "refunded" : "refund_pending",
      },
    },
  );
  if (result.status === "processed")
    await Payment.updateOne(
      { _id: payment.id },
      { $set: { status: "refunded" } },
    );
  await Audit.create({
    adminId,
    action: "approve-refund",
    resourceType: "refunds",
    resourceId: id,
    after: { providerRefundId: result.id, status: result.status },
  });
  return refund;
}
export async function reconcileRefund(id: string, adminId: string) {
  const r = await Refund.findById(id);
  if (!r?.get("providerRefundId"))
    throw new ApiError(
      409,
      "Provider reference missing. Investigate the gateway before retrying.",
    );
  const actual = await provider().fetchRefundStatus(r.get("providerRefundId"));
  if (actual.status === "processed") {
    r.set("status", "refunded");
    await r.save();
    await Booking.updateOne(
      { _id: r.get("bookingId") },
      { $set: { paymentStatus: "refunded" } },
    );
    await Payment.updateOne(
      { bookingId: r.get("bookingId") },
      { $set: { status: "refunded" } },
    );
  }
  await Audit.create({
    adminId,
    action: "reconcile-refund",
    resourceId: id,
    after: { status: actual.status },
  });
  return r;
}

export async function resend(id: string) {
  const b = await Booking.findOne({ _id: id, bookingStatus: "confirmed" });
  if (!b) throw new ApiError(409, "Only confirmed bookings have tickets");
  return Notification.create({ bookingId: id, kind: "confirmation" });
}
