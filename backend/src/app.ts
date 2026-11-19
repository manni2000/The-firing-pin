import { activityOffer, allowsPlayersUnder12 } from "./services/activity-offers.js";
import express from "express";
import type { RequestHandler } from "express";
import cors from "cors";
import helmetMiddleware from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import pino from "pino";
import mongoose from "mongoose";
import { z } from "zod";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { env } from "./config.js";
import { allowedOrigins } from "./cors.js";
import { withCustomerSummaries } from "./services/customer-summary.js";
import { auth, optionalAuth, requireAuth, roles, customerCredentials } from "./auth.js";
import {
  Activity,
  Venue,
  Settings,
  Booking,
  Payment,
  Refund,
  Content,
  Audit,
  User,
  Review,
  Slot,
} from "./models.js";
import {
  activitySchema,
  holdSchema,
  onlineHoldSchema,
  dateSchema,
  oid,
  settingsSchema,
  reviewSchema,
} from "./validation.js";
import {
  ApiError,
  createHold,
  quote,
  slotsFor,
  calendarFor,
  settings,
  assertBookingOpen,
  hash,
  confirmPayment,
  ticketToken,
  today,
} from "./services/core.js";
import { PayU, payuResponseValid } from "./services/payu.js";
import { provider, paymentsEnabled } from "./services/payment.js";
import { addAttendanceHistory, checkIn, markPlayed } from "./services/checkin.js";
import { openapi } from "./openapi.js";
import {
  cancelBooking,
  approveRefund,
  reconcileRefund,
  resend,
} from "./services/management.js";
// Keep the import visible to Vercel's dependency tracer while handling NodeNext's types.
const helmet = helmetMiddleware as unknown as () => RequestHandler;
export const logger = pino({
  redact: [
    "password",
    "passwordHash",
    "accessToken",
    "req.headers.cookie",
    "req.headers.authorization",
  ],
});
export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  helmet(),
  cors({ origin: allowedOrigins, credentials: true,exposedHeaders:['Retry-After','RateLimit','RateLimit-Policy'] }),
);
app.get("/", (_req, res) => {
  res.type("text/plain").send("Backend is running");
});
app.use(
  rateLimit({
    windowMs: 60000,
    limit: 180,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    identifier:'general-api',
    skip:req=>['/api/v1/auth/me','/api/v1/auth/refresh'].includes(req.path.toLowerCase().replace(/\/+$/,'')),
    message:{error:{code:'API_RATE_LIMIT',message:'Too many requests. Please wait before trying again.'}},
  }),
);
app.use('/api/v1/auth/me',rateLimit({identifier:'account-check',windowMs:60000,limit:120,standardHeaders:'draft-8',legacyHeaders:false,message:{error:{code:'ACCOUNT_CHECK_RATE_LIMIT',message:'Too many account checks. Please wait before trying again.'}}}));
app.post(
  "/api/v1/payments/webhooks/razorpay",
  express.raw({ type: "application/json", limit: "256kb" }),
  async (req, res) => {
    const p = provider();
    if (
      !p.verifyWebhook(
        req.body,
        String(req.headers["x-razorpay-signature"] ?? ""),
      )
    )
      throw new ApiError(400, "Invalid webhook signature");
    const body = JSON.parse(req.body.toString());
    if (body.event === "payment.captured") {
      const payment = body.payload.payment.entity;
      const actual = await p.fetchPayment(payment.id);
      const stored = await Payment.findOne({
        providerOrderId: actual.order_id,
      });
      if (
        !stored ||
        actual.amount !== stored.get("amount") ||
        actual.currency !== "INR" ||
        actual.status !== "captured"
      )
        throw new ApiError(400, "Payment verification failed");
      await confirmPayment(
        actual.order_id,
        actual.id,
        String(req.headers["x-razorpay-event-id"] ?? actual.id),
      );
    }
    res.json({ data: { received: true } });
  },
);
// PayU sends form POSTs from its own origin; validate the signature before trusting them.
app.post(["/api/v1/payments/payu/callback", "/api/v1/payments/webhooks/payu"], express.urlencoded({ extended: false, limit: "32kb" }), async (req, res) => {
  if (env.PAYMENT_PROVIDER !== "payu" || !paymentsEnabled()) throw new ApiError(503, "PayU is not configured");
  const fields = z.record(z.string(), z.string()).parse(req.body);
  if (!payuResponseValid(fields)) throw new ApiError(400, "Invalid PayU signature");
  const stored = await Payment.findOne({ provider: "payu", providerOrderId: fields.txnid });
  if (!stored || Math.round(Number(fields.amount) * 100) !== stored.get("amount")) throw new ApiError(400, "Payment amount mismatch");
  const actual = await new PayU().fetchPayment(fields.txnid);
  const paid = actual.status === "captured";
  if (paid) {
    if (!actual.id || actual.id !== fields.mihpayid || actual.order_id !== fields.txnid || actual.amount !== stored.get("amount")) throw new ApiError(400, "Payment verification failed");
    await confirmPayment(actual.order_id, actual.id, `payu:${actual.id}`);
  }
  if (req.path.endsWith("/callback")) {
    const destination = new URL(paid ? "/booking/success" : `/my-bookings/${stored.get("bookingId")}`, env.FRONTEND_URL);
    if (paid) destination.searchParams.set("bookingId", String(stored.get("bookingId")));
    return res.redirect(303, destination.href);
  }
  res.json({ data: { received: true } });
});
app.use(express.json({ limit: "128kb" }), cookieParser());
app.use((req, _res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin && !allowedOrigins.includes(origin))
      return next(new ApiError(403, "Request origin is not allowed"));
    if (!req.is("application/json"))
      return next(new ApiError(415, "Use application/json"));
  }
  next();
});
app.use(optionalAuth);
const api = express.Router();
app.use("/api/v1", api);
// New clients use explicit namespaces. Older builds use the same scoped-cookie
// handlers through /auth; legacy shared access/refresh cookies are never read.
api.use("/auth/customer", auth);
api.use("/auth/admin", auth);
api.use("/auth", auth);
api.post("/reviews", rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5,
  standardHeaders: "draft-8", legacyHeaders: false,
  message: { error: { message: "You have sent several reviews. Please try again in 15 minutes." } },
}), async (req, res) => {
  const review = await Review.create(reviewSchema.parse(req.body));
  res.status(201).json({ data: { id: review._id, message: "Thank you for sharing your experience." } });
});
api.get("/openapi.json", (_req, res) => res.json(openapi));
api.get("/health", (_req, res) =>
  res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
    data: {
      status:
        mongoose.connection.readyState === 1 ? "ok" : "database_unavailable",
    },
  }),
);
api.get("/activities", async (_req, res) =>
  res.json({
    data: (await Activity.find({ isActive: true }).select('-image -imageAlt').sort({ sortOrder: 1 }))
      .map((activity) => ({ ...activity.toObject(), ...activityOffer(activity.get("slug")), allowsPlayersUnder12: allowsPlayersUnder12(activity.get("slug")) })),
  }),
);
api.get("/activities/:id", async (req, res) => {
  const a = await Activity.findOne({
    _id: oid.parse(req.params.id),
    isActive: true,
  }).select('-image -imageAlt');
  if (!a) throw new ApiError(404, "Activity not found");
  res.json({ data: { ...a.toObject(), ...activityOffer(a.get("slug")), allowsPlayersUnder12: allowsPlayersUnder12(a.get("slug")) } });
});
api.get("/venues", async (_req, res) => res.json({ data: await Venue.find().select('-images') }));
api.get("/venues/:slug", async (req, res) =>
  res.json({ data: await Venue.findOne({ slug: req.params.slug }).select('-images') }),
);
api.get("/content", async (_req, res) =>
  res.json({ data: await Content.find() }),
);
api.get("/config", async (_req, res) => {
  const configuration = await settings();
  res.set("Cache-Control", "no-store");
  res.json({
    data: {
      timezone: "Asia/Kolkata",
      bookingEnabled: configuration.get("bookingEnabled") !== false,
      bookingComingSoon: configuration.get("bookingComingSoon") === true,
      closedWeekdays: configuration.get("closedWeekdays"),
      guestCheckout: false,
      authenticationRequired:true,
      paymentProvider: env.PAYMENT_PROVIDER,
      paymentMode: env.PAYMENT_MODE,
      paymentEnabled:
        paymentsEnabled(),
      publicKey: env.PAYMENT_PUBLIC_KEY,
    },
  });
});
api.get("/availability/slots", async (req, res) =>
  res.json({ data: await slotsFor(dateSchema.parse(req.query.date)) }),
);
api.get("/availability/calendar", async (req, res) => {
  const month = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .parse(req.query.month);
  res.json({ data: await calendarFor(month) });
});
api.post("/availability/quote", async (req, res) => {
  const v = holdSchema
    .pick({ activities: true, participantCount: true })
    .extend({ date: dateSchema })
    .parse(req.body);
  res.json({ data: await quote(v.activities, v.date, v.participantCount) });
});
api.post("/bookings/hold", requireAuth, async (req, res) =>
  res
    .status(201)
    .json({ data: await createHold(onlineHoldSchema.parse(req.body), req.user?.id) }),
);
async function authorizedBooking(req: any) {
  const b = await Booking.findById(oid.parse(req.params.id))
    .select("+accessHash -checkedInBy -playedBy")
    .populate("slotId");
  if (!b) throw new ApiError(404, "Booking not found");
  const access = String(req.headers["x-booking-token"] ?? "");
  if (
    !(
      req.user &&
      (String(b.get("userId")) === req.user.id || req.user.role !== "customer")
    ) &&
    (!access || hash(access) !== b.get("accessHash"))
  )
    throw new ApiError(403, "Booking access denied");
  return b;
}
api.get("/bookings/my", requireAuth, async (req, res) =>
  res.json({
    data: await Booking.find({ userId: req.user!.id })
      .select("-checkedInBy -playedBy")
      .populate("slotId")
      .sort({ createdAt: -1 }),
  }),
);
api.get("/bookings/:id", async (req, res) => {
  const b = await authorizedBooking(req);
  const data = b.toObject() as any;
  delete data.accessHash;
  res.json({ data });
});
api.post("/bookings/:id/checkout", requireAuth, async (req, res) => {
  const b = await authorizedBooking(req);
  await assertBookingOpen(b.get("date"));
  if (b.get("bookingStatus") !== "hold" || b.get("holdExpiresAt") < new Date())
    throw new ApiError(
      409,
      "Your reservation expired. Please choose a session again.",
    );
  const p = provider();
  let payment = await Payment.findOne({ bookingId: b.id });
  if (!payment) {
    const order = await p.createOrder(
      b.get("totalAmount") * 100,
      b.get("bookingNumber"),
    );
    try {
      payment = await Payment.create({
        bookingId: b.id,
        provider: env.PAYMENT_PROVIDER,
        providerOrderId: order.id,
        amount: b.get("totalAmount") * 100,
      });
    } catch (e) {
      payment = await Payment.findOne({ bookingId: b.id });
      if (!payment) throw e;
    }
  }
  if (payment.get("provider") !== env.PAYMENT_PROVIDER) throw new ApiError(409, "Payment gateway changed. Please create a new reservation.");
  if (p instanceof PayU) {
    return res.json({ data: p.checkout(payment.get("providerOrderId"), payment.get("amount"), b.get("guestDetails")) });
  }
  res.json({
    data: {
      orderId: payment.get("providerOrderId"),
      amount: payment.get("amount"),
      key: env.PAYMENT_PUBLIC_KEY,
      currency: "INR",
    },
  });
});
api.post("/bookings/:id/verify-payment", requireAuth, async (req, res) => {
  const b = await authorizedBooking(req);
  const v = z
    .object({ paymentId: z.string().min(1), signature: z.string().length(64) })
    .parse(req.body);
  const stored = await Payment.findOne({ bookingId: b.id });
  if (!stored) throw new ApiError(404, "Payment order not found");
  const p = provider();
  if (!p.verifyPayment(stored.get("providerOrderId"), v.paymentId, v.signature))
    throw new ApiError(400, "Invalid payment signature");
  const actual = await p.fetchPayment(v.paymentId);
  if (
    actual.order_id !== stored.get("providerOrderId") ||
    actual.amount !== stored.get("amount") ||
    actual.currency !== "INR" ||
    actual.status !== "captured"
  )
    throw new ApiError(409, "Payment is not yet captured");
  await confirmPayment(actual.order_id, actual.id, actual.id);
  res.json({ data: { verified: true } });
});
api.post("/bookings/:id/refund-request", async (req, res) => {
  const b = await authorizedBooking(req);
  if (b.get("paymentStatus") !== "paid")
    throw new ApiError(409, "Only paid bookings can request a refund");
  const { reason } = z
    .object({ reason: z.string().min(5).max(1000) })
    .parse(req.body);
  res.json({
    data: await Refund.create({
      bookingId: b.id,
      paymentId: (await Payment.findOne({ bookingId: b.id }))?.id,
      amount: b.get("totalAmount") * 100,
      reason,
      status: "requested",
    }),
  });
});
api.get("/tickets/:id/download", async (req, res) => {
  const b = await authorizedBooking(req);
  if (b.get("bookingStatus") !== "confirmed")
    throw new ApiError(409, "Ticket is not confirmed");
  const qr = await QRCode.toBuffer(ticketToken(b.id));
  res.type("pdf").attachment(b.get("bookingNumber") + ".pdf");
  const doc = new PDFDocument({ size: "A5", margin: 35 });
  doc.pipe(res);
  doc.fontSize(25).text("THE FIRING PIN");
  doc.fontSize(12).text(
    "YOUR EXPERIENCE TICKET\n\n" +
      b.get("bookingNumber") +
      "\n" +
      b.get("guestDetails.fullName") +
      "\n" +
      b.get("date") +
      " | " +
      new Date(b.get("slotId").start).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
      }) +
      "\nParticipants: " +
      b.get("participantCount") +
      "\n\n" +
      b
        .get("activities")
        .map((a: any) => `${a.name} x ${a.quantity}`)
        .join("\n") +
      "\n\nPaid INR " +
      b.get("totalAmount"),
  );
  doc.image(qr, { width: 120 });
  doc.text("Arrive 15 minutes early. Follow all instructor safety directions.");
  doc.end();
});
api.get("/tickets/:id", async (req, res) => {
  const b = await authorizedBooking(req);
  if (b.get("bookingStatus") !== "confirmed")
    throw new ApiError(409, "Ticket is not confirmed");
  res.json({
    data: {
      bookingNumber: b.get("bookingNumber"),
      qr: await QRCode.toDataURL(ticketToken(b.id)),
    },
  });
});
const admin = express.Router();
api.use(
  "/admin",
  requireAuth,
  roles("superadmin", "manager", "staff", "finance", "readonly"),
  admin,
);
admin.post(
  "/bookings/:id/cancel",
  roles("superadmin", "manager"),
  async (req, res) => {
    await cancelBooking(oid.parse(req.params.id), req.user!.id);
    res.json({ data: { success: true } });
  },
);
admin.post(
  "/bookings/:id/resend",
  roles("superadmin", "manager", "staff"),
  async (req, res) => res.json({ data: await resend(oid.parse(req.params.id)) }),
);
admin.post('/bookings/:id/refund-request', roles('superadmin', 'manager', 'finance'), async (req, res) => {
  const input = z.object({ amount: z.number().int().positive(), reason: z.string().trim().min(5).max(1000) }).parse(req.body);
  let data: any;
  await mongoose.connection.transaction(async session => {
    const booking = await Booking.findOne({ _id: oid.parse(req.params.id), paymentStatus: 'paid' }).session(session);
    if (!booking) throw new ApiError(409, 'Only paid bookings can request a refund');
    const payment = await Payment.findOne({ bookingId: booking.id, status: 'paid' }).session(session);
    if (!payment || input.amount !== payment.get('amount')) throw new ApiError(409, 'Enter the full captured payment amount. Partial refunds are not supported.');
    [data] = await Refund.create([{ bookingId: booking.id, paymentId: payment.id, ...input }], { session });
    await Audit.create([{ adminId: req.user!.id, action: 'request-refund', resourceType: 'refunds', resourceId: data.id, after: input }], { session });
  });
  res.status(201).json({ data });
});
admin.post(
  "/refunds/:id/approve",
  roles("superadmin", "finance"),
  async (req, res) =>
    res.json({
      data: await approveRefund(oid.parse(req.params.id), req.user!.id, z.object({ reference: z.string().trim().min(3).max(100).optional() }).parse(req.body).reference),
    }),
);
admin.post(
  "/refunds/:id/reconcile",
  roles("superadmin", "finance"),
  async (req, res) =>
    res.json({
      data: await reconcileRefund(oid.parse(req.params.id), req.user!.id),
    }),
);
admin.post(
  "/refunds/:id/reject",
  roles("superadmin", "finance"),
  async (req, res) => {
    const { reason } = z
      .object({ reason: z.string().min(5).max(1000) })
      .parse(req.body);
    const r = await Refund.findOneAndUpdate(
      { _id: oid.parse(req.params.id), status: "requested" },
      { $set: { status: "rejected", processedBy: req.user!.id } },
      { new: true },
    );
    if (!r) throw new ApiError(409, "Request is not pending");
    await Audit.create({
      adminId: req.user!.id,
      action: "reject-refund",
      resourceId: r.id,
      after: { reason },
    });
    res.json({ data: r });
  },
);
admin.get("/dashboard", async (_req, res) => {
  const upcomingFilter = { bookingStatus: 'confirmed', date: { $gte: today() } };
  const [bookings, customers, revenue, upcoming, upcomingCount, recentBookings, expiredCount, pendingCount] = await Promise.all([
    Booking.countDocuments(),
    User.countDocuments({ role: "customer" }),
    Booking.aggregate([
      { $match: { paymentStatus: "paid" } },
      {
        $group: {
          _id: "$date",
          revenue: { $sum: "$totalAmount" },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.find(upcomingFilter)
      .populate("slotId", "start end")
      .sort({ date: 1, 'slotId': 1 })
      .limit(6).lean(),
    Booking.countDocuments(upcomingFilter),
    Booking.find().populate("slotId", "start end").sort({ createdAt: -1, _id: -1 }).limit(6).lean(),
    Booking.countDocuments({ bookingStatus: 'expired' }),
    Booking.countDocuments({ bookingStatus: { $in: ['hold', 'payment_review'] } }),
  ]);
  const recentCustomers = await withCustomerSummaries(await User.find({ role: 'customer' })
    .select('fullName email phone isActive createdAt').sort({ createdAt: -1 }).limit(6).lean());
  await addAttendanceHistory([...upcoming, ...recentBookings]);
  res.json({ data: { bookings, customers, revenue, upcoming, upcomingCount, recentBookings, expiredCount, pendingCount, recentCustomers } });
});
const resources: Record<string, mongoose.Model<any>> = {
  activities: Activity,
  bookings: Booking,
  customers: User,
  payments: Payment,
  refunds: Refund,
  schedule: Settings,
  content: Content,
  legal: Content,
  "audit-logs": Audit,
  settings: Venue,
};
admin.post('/bookings', roles('superadmin', 'manager'), async (req, res) => {
  const input = holdSchema.extend({
    paymentReference: z.string().trim().min(3).max(100),
    paymentReceived: z.literal(true),
    expectedTotal: z.number().int().positive(),
  }).parse(req.body);
  const slot = await Slot.findById(input.slotId);
  if (!slot) throw new ApiError(404, 'Session not found');
  const quoted = await quote(input.activities, slot.get('date'), input.participantCount);
  if (input.expectedTotal !== quoted.totalAmount) throw new ApiError(409, 'Prices have changed. Refresh your quote before saving.');
  const data = await createHold(input, undefined, { adminId: req.user!.id, paymentReference: input.paymentReference });
  res.status(201).json({ data: data.booking });
});
const customerSchema = customerCredentials.omit({ rememberMe: true }).extend({
  email: z.email().transform(email => email.toLowerCase()).optional(),
  isActive: z.boolean().default(true),
});
admin.put('/bookings/:id', roles('superadmin', 'manager'), async (req, res) => {
  const input = customerSchema.omit({ isActive: true }).extend({ instructions: z.string().max(1000) }).parse(req.body);
  const { instructions, ...guestDetails } = input;
  let data: any;
  await mongoose.connection.transaction(async session => {
    const before = await Booking.findById(oid.parse(req.params.id)).session(session);
    if (!before) throw new ApiError(404, 'Booking not found');
    data = await Booking.findByIdAndUpdate(before.id, { $set: { guestDetails, instructions } }, { new: true, runValidators: true, session });
    await Audit.create([{ adminId: req.user!.id, action: 'update-contact', resourceType: 'bookings', resourceId: before.id, before: { guestDetails: before.get('guestDetails'), instructions: before.get('instructions') }, after: input }], { session });
  });
  res.json({ data });
});
admin.post('/customers', roles('superadmin', 'manager'), async (req, res) => {
  const input = customerSchema.parse(req.body);
  let data: any;
  await mongoose.connection.transaction(async session => {
    [data] = await User.create([{ ...input, role: 'customer' }], { session });
    await Audit.create([{ adminId: req.user!.id, action: 'create', resourceType: 'customers', resourceId: data.id, after: input }], { session });
  });
  res.status(201).json({ data: { _id: data.id, ...input, role: 'customer' } });
});
admin.put('/customers/:id', roles('superadmin', 'manager'), async (req, res) => {
  const input = customerSchema.parse(req.body);
  let data: any;
  await mongoose.connection.transaction(async session => {
    const before = await User.findOne({ _id: oid.parse(req.params.id), role: 'customer' }).session(session);
    if (!before) throw new ApiError(404, 'Customer not found');
    data = await User.findOneAndUpdate({ _id: before.id, role: 'customer' }, { $set: input, ...(!input.isActive ? { $unset: { refreshHash: 1 } } : {}) }, { new: true, runValidators: true, session });
    await Audit.create([{ adminId: req.user!.id, action: 'update', resourceType: 'customers', resourceId: before.id, before: before.toObject(), after: input }], { session });
  });
  res.json({ data });
});
admin.delete('/:resource/:id', roles('superadmin', 'manager'), async (req, res) => {
  const resource = String(req.params.resource);
  if (!['activities', 'customers', 'content'].includes(resource)) throw new ApiError(405, 'This record must be retained. Use its available workflow actions.');
  const model = resources[resource];
  const filter: any = { _id: oid.parse(req.params.id) };
  if (resource === 'customers') filter.role = 'customer';
  if (resource === 'content') filter.kind = { $ne: 'legal' };
  await mongoose.connection.transaction(async session => {
    const before = await model.findOne(filter).session(session);
    if (!before) throw new ApiError(404, 'Record not found');
    if (resource === 'content') await model.deleteOne(filter, { session });
    else await model.updateOne(filter, { $set: { isActive: false } }, { session });
    await Audit.create([{ adminId: req.user!.id, action: resource === 'content' ? 'delete' : 'deactivate', resourceType: resource, resourceId: before.id, before: before.toObject() }], { session });
  });
  res.json({ data: { success: true } });
});
admin.get("/:resource", async (req, res) => {
  const model = resources[String(req.params.resource)];
  if (!model) throw new ApiError(404, "Resource not found");
  const page = Math.max(1, Number(req.query.page) || 1),
    limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const filter: any = req.params.resource === "legal" ? { kind: "legal" } : {};
  if (req.params.resource === "bookings") {
    const { period, attendance } = z.object({
      period: z.enum(["today", "past", "upcoming"]).optional(),
      attendance: z.enum(["pending", "checked_in", "played"]).optional(),
    }).parse(req.query);
    const venueDate = today();
    if (period === "today") filter.date = venueDate;
    if (period === "past") filter.date = { $lt: venueDate };
    if (period === "upcoming") filter.date = { $gt: venueDate };
    if (attendance) filter.checkInStatus = attendance === "pending" ? { $in: ["pending", null] } : attendance;
  }
  if (req.params.resource === 'content') filter.kind = { $ne: 'legal' };
  if (req.params.resource === "customers") filter.role = "customer";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  if (search) {
    const searchFields: Record<string, string[]> = {
      bookings: ['bookingNumber', 'guestDetails.fullName', 'guestDetails.phone', 'guestDetails.email'],
      customers: ['fullName', 'email', 'phone'], activities: ['name', 'slug', 'category'],
      payments: ['providerPaymentId', 'providerOrderId', 'provider', 'status'], refunds: ['reason', 'status'],
      content: ['title', 'slug'], legal: ['title', 'slug'], 'audit-logs': ['action', 'resourceType'], settings: ['name', 'address'],
    };
    const match = {
      $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
    if (searchFields[String(req.params.resource)]) filter.$or = searchFields[String(req.params.resource)].map(field => ({ [field]: match }));
    if (req.params.resource === "bookings" && /^\+?[\d\s()-]+$/.test(search)) {
      const digits = search.replace(/\D/g, "");
      if (digits.length >= 4) filter.$or.push({ "guestDetails.phone": { $regex: digits.replace(/^91(?=\d{10}$)/, "") } });
    }
  }
  const records = await model
      .find(filter)
      .populate(req.params.resource === 'refunds' ? { path: 'paymentId', select: 'provider providerPaymentId amount' } : [])
      .populate(req.params.resource === 'bookings' ? { path: 'slotId', select: 'start end' } : [])
      .select('-image -imageAlt -images -guestCheckout')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit).lean();
  if (req.params.resource === "bookings") await addAttendanceHistory(records);
  res.json({
    data: req.params.resource === 'customers' ? await withCustomerSummaries(records) : records,
    meta: { page, limit, total: await model.countDocuments(filter) },
  });
});
admin.post("/bookings/:id/check-in", roles("superadmin", "manager", "staff"), async (req, res) => {
  const staff = await User.findById(req.user!.id).select('fullName');
  const booking = await checkIn(oid.parse(req.params.id), req.user!.id);
  res.json({ data: { ...booking.toObject(), checkedInByName: staff?.get("fullName") } });
});
admin.post("/bookings/:id/mark-played", roles("superadmin", "manager", "staff"), async (req, res) => {
  const staff = await User.findById(req.user!.id).select('fullName');
  const booking = await markPlayed(oid.parse(req.params.id), req.user!.id);
  res.json({ data: { ...booking.toObject(), playedByName: staff?.get("fullName") } });
});
const contentSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(2),
  body: z.string().min(1).max(30000),
  kind: z.enum(["page", "faq", "legal"]),
  effectiveDate: z.iso.date().nullable().optional(),
});
const venueSchema = z.object({
  contactPerson: z.string().max(120).optional(),
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string(),
  address: z.string(),
  contact: z.string(),
  email: z.union([z.email(), z.literal("")]),
  mapUrl: z.union([z.url(), z.literal("")]),
  facilities: z.array(z.string()),
  timezone: z.literal("Asia/Kolkata"),
});
const validators: Record<string, z.ZodType> = {
  activities: activitySchema,
  schedule: settingsSchema,
  content: contentSchema,
  legal: contentSchema,
  settings: venueSchema,
};
admin.post("/:resource", roles("superadmin", "manager"), async (req, res) => {
  const schema = validators[String(req.params.resource)],
    model = resources[String(req.params.resource)];
  if (!schema || !model)
    throw new ApiError(405, "This resource cannot be created here");
  if (['schedule', 'settings'].includes(String(req.params.resource)) && await model.exists({})) throw new ApiError(409, 'Configuration already exists. Edit the existing record.');
  const input = schema.parse(req.body) as Record<string, unknown>;
  if (req.params.resource === 'legal') input.kind = 'legal';
  if (req.params.resource === 'content' && input.kind === 'legal') throw new ApiError(400, 'Manage policies under Legal policies.');
  const data = await model.create(input);
  await Audit.create({
    adminId: req.user!.id,
    action: "create",
    resourceType: req.params.resource,
    resourceId: data.id,
    after: data.toObject(),
  });
  res.status(201).json({ data });
});
admin.put(
  "/:resource/:id",
  roles("superadmin", "manager"),
  async (req, res) => {
    const schema = validators[String(req.params.resource)],
      model = resources[String(req.params.resource)];
    if (!schema || !model)
      throw new ApiError(405, "This resource cannot be edited here");
    const id = oid.parse(req.params.id),
      before = await model.findById(id);
    if (!before) throw new ApiError(404, "Record not found");
    const input = schema.parse(req.body) as Record<string, unknown>;
    if (req.params.resource === 'legal' && before.get('kind') !== 'legal' || req.params.resource === 'content' && before.get('kind') === 'legal') throw new ApiError(404, 'Record not found');
    if (req.params.resource === 'legal') input.kind = 'legal';
    if (req.params.resource === 'content' && input.kind === 'legal') throw new ApiError(400, 'Manage policies under Legal policies.');
    const data = await model.findByIdAndUpdate(
      id,
      {
        $set: input,
        ...(["content", "legal"].includes(String(req.params.resource))
          ? { $inc: { version: 1 } }
          : {}),
      },
      { new: true, runValidators: true },
    );
    await Audit.create({
      adminId: req.user!.id,
      action: "update",
      resourceType: req.params.resource,
      resourceId: id,
      before: before.toObject(),
      after: data?.toObject(),
    });
    res.json({ data });
  },
);
app.use((_req, _res, next) => next(new ApiError(404, "Endpoint not found")));
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof z.ZodError)
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check your input",
          details: err.issues,
        },
      });
    if (err?.code === 11000)
      return res.status(409).json({
        error: { code: "CONFLICT", message: "This record already exists" },
      });
    if (!(err instanceof ApiError)) logger.error({ err }, "Request failed");
    res.status(err.status ?? 500).json({
      error: {
        code: err.code ?? "INTERNAL_ERROR",
        message:
          err instanceof ApiError
            ? err.message
            : "An unexpected error occurred",
      },
    });
  },
);
