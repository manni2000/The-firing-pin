import mongoose, { Schema } from "mongoose";
const ref = (model: string) => ({ type: Schema.Types.ObjectId, ref: model });
const money = { type: Number, min: 0, required: true };
const make = (
  name: string,
  fields: Record<string, any>,
  indexes: Array<[Record<string, 1 | -1>, Record<string, unknown>]> = [],
): mongoose.Model<any> => {
  const schema = new Schema(fields, { timestamps: true, strict: "throw" });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
};
export const Review = make("Review", {
  name: { type: String, required: true, maxlength: 100 },
  phone: { type: String, required: true, maxlength: 20, select: false },
  email: { type: String, required: true, lowercase: true, maxlength: 254, select: false },
  experience: { type: String, required: true, maxlength: 2000 },
  rating: { type: Number, required: true, min: 1, max: 5 },
});
export const User = make("User", {
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: function (this: any) { return this.get("role") !== "customer"; }, unique: true, sparse: true, lowercase: true, trim: true },
  phone: { type: String, required: function (this: any) { return this.get("role") === "customer"; }, trim: true, maxlength: 20 },
  passwordHash: { type: String, required: function (this: any) { return this.get("role") !== "customer"; }, select: false },
  role: {
    type: String,
    enum: ["customer", "superadmin", "manager", "staff", "finance", "readonly"],
    default: "customer",
  },
  isActive: { type: Boolean, default: true },
  refreshHash: { type: String, select: false },
  resetHash: { type: String, select: false },
  resetExpires: Date,
  tokenVersion: { type: Number, default: 0 },
}, [[{ phone: 1 }, { unique: true, partialFilterExpression: { role: "customer", phone: { $type: "string" } } }]]);
export const Activity = make("Activity", {
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: String,
  basePrice: money,
  weekendPrice: { type: Number, min: 0 },
  originalPrice: { type: Number, min: 0 },
  durationMinutes: { type: Number, min: 1, default: 30 },
  shotCount: { type: Number, min: 1 },
  minAge: { type: Number, min: 0, default: 18 },
  maxParticipants: { type: Number, min: 1, default: 6 },
  equipmentCapacity: { type: Number, min: 1, default: 12 },
  category: { type: String, default: "Precision" },
  isActive: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
});
export const Venue = make("Venue", {
  name: { type: String, required: true },
  slug: { type: String, unique: true },
  description: String,
  address: String,
  contact: String,
  contactPerson: String,
  email: String,
  mapUrl: String,
  facilities: [String],
  timezone: { type: String, default: "Asia/Kolkata" },
});
export const Settings = make("SiteSettings", {
  key: { type: String, unique: true, default: "main" },
  openHour: { type: Number, min: 0, max: 23, default: 13 },
  closeHour: { type: Number, min: 1, max: 24, default: 21 },
  duration: { type: Number, min: 15, max: 240, default: 60 },
  buffer: { type: Number, min: 0, default: 0 },
  capacity: { type: Number, min: 1, default: 12 },
  bookingLimit: { type: Number, min: 0, default: 0 },
  hourlyScheduleVersion: { type: Number, default: 0 },
  horizon: { type: Number, min: 1, max: 365, default: 60 },
  cutoffMinutes: { type: Number, min: 0, default: 30 },
  holdMinutes: { type: Number, min: 1, max: 30, default: 10 },
  bookingEnabled: { type: Boolean, default: true },
  bookingComingSoon: { type: Boolean, default: false },
  closedWeekdays: [Number],
  blockedDates: [String],
  taxRate: { type: Number, min: 0, max: 100, default: 0 },
  serviceCharge: { type: Number, min: 0, default: 0 },
  guestCheckout: { type: Boolean, default: true },
});
export const Slot = make(
  "Slot",
  {
    date: { type: String, required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    reserved: { type: Number, default: 0, min: 0 },
    reservedBookings: { type: Number, default: 0, min: 0 },
    equipment: { type: Map, of: Number, default: {} },
    blocked: { type: Boolean, default: false },
  },
  [[{ date: 1, start: 1 }, { unique: true }]],
);
export const Booking = make(
  "Booking",
  {
    bookingNumber: { type: String, unique: true, required: true },
    userId: ref("User"),
    guestDetails: { fullName: String, email: String, phone: String },
    slotId: ref("Slot"),
    date: String,
    participantCount: { type: Number, min: 1, required: true },
    activities: [
      {
        activityId: ref("Activity"),
        name: String,
        price: Number,
        quantity: Number,
      },
    ],
    subtotal: money,
    discount: { type: Number, default: 0 },
    tax: money,
    serviceCharge: { type: Number, default: 0 },
    totalAmount: money,
    currency: { type: String, default: "INR" },
    bookingStatus: {
      type: String,
      enum: ["hold", "confirmed", "expired", "cancelled", "payment_review"],
      default: "hold",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refund_pending", "refunded"],
      default: "pending",
    },
    holdExpiresAt: Date,
    confirmedAt: Date,
    checkInStatus: {
      type: String,
      enum: ["pending", "checked_in", "played"],
      default: "pending",
    },
    checkedInAt: Date,
    checkedInBy: ref("User"),
    playedAt: Date,
    playedBy: ref("User"),
    confirmsMinimumAge: Boolean,
    accessHash: { type: String, required: true, select: false },
    requestKey: { type: String, unique: true },
    instructions: String,
    termsVersion: String,
    bookingCapacityCounted: { type: Boolean, default: false },
    marketingConsent: { type: Boolean, default: false },
  },
  [
    [{ userId: 1, createdAt: -1 }, {}],
    [{ bookingStatus: 1, holdExpiresAt: 1 }, {}],
  ],
);
export const Payment = make("Payment", {
  bookingId: { ...ref("Booking"), unique: true },
  provider: String,
  providerOrderId: { type: String, unique: true, sparse: true },
  providerPaymentId: { type: String, unique: true, sparse: true },
  amount: money,
  currency: { type: String, default: "INR" },
  status: {
    type: String,
    enum: ["pending", "paid", "failed", "review", "refunded"],
    default: "pending",
  },
  verifiedAt: Date,
});
export const Ticket = make("Ticket", {
  bookingId: { ...ref("Booking"), unique: true },
  verificationTokenHash: { type: String, unique: true },
  checkedIn: { type: Boolean, default: false },
  checkedInAt: Date,
  checkedInBy: ref("User"),
});
export const Refund = make("Refund", {
  bookingId: { ...ref("Booking"), unique: true },
  paymentId: ref("Payment"),
  amount: money,
  reason: { type: String, required: true },
  status: {
    type: String,
    enum: ["requested", "approved", "rejected", "processing", "refunded"],
    default: "requested",
  },
  providerRefundId: String,
  processedBy: ref("User"),
});
export const Coupon = make("Coupon", {
  code: { type: String, unique: true, uppercase: true },
  discountType: { type: String, enum: ["fixed", "percent"] },
  discountValue: money,
  minimumOrder: { type: Number, default: 0 },
  usageLimit: { type: Number, default: 1 },
  usedCount: { type: Number, default: 0 },
  validUntil: Date,
  isActive: { type: Boolean, default: true },
});
export const Content = make("Content", {
  slug: { type: String, unique: true, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  kind: { type: String, enum: ["page", "faq", "legal"], default: "page" },
  version: { type: Number, default: 1 },
  effectiveDate: Date,
});
export const Audit = make("AdminAuditLog", {
  adminId: ref("User"),
  action: String,
  resourceType: String,
  resourceId: String,
  before: Schema.Types.Mixed,
  after: Schema.Types.Mixed,
  ipAddress: String,
});
export const WebhookEvent = make("WebhookEvent", {
  eventId: { type: String, unique: true },
  provider: String,
  processedAt: Date,
});
export const Notification = make("Notification", {
  bookingId: ref("Booking"),
  kind: String,
  status: { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
  error: String,
});
