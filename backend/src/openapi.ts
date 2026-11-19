import { z } from "zod";
import { holdSchema, onlineHoldSchema, activitySchema, settingsSchema } from "./validation.js";
const response = {
  description:
    "JSON envelope containing data, optional pagination meta, or an error with code and message",
};
const operation = (summary: string, secured = false, body?: z.ZodType) => ({
  summary,
  ...(secured ? { security: [{ session: [] }] } : {}),
  ...(body
    ? {
        requestBody: {
          required: true,
          content: { "application/json": { schema: z.toJSONSchema(body) } },
        },
      }
    : {}),
  responses: {
    "200": response,
    "400": { description: "Invalid input" },
    "401": { description: "Authentication required" },
    "403": { description: "Access denied" },
    "409": { description: "Capacity or state conflict" },
    "503": {
      description: "Database, configuration, or payment provider unavailable",
    },
  },
});
export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "The Firing Pin API",
    version: "1.0.0",
    description:
      "All booking times use Asia/Kolkata. Monetary catalogue values are INR; payment/refund amounts are paise. Configure the server URL for your deployment.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      session: { type: "apiKey", in: "cookie", name: "access" },
      guestBooking: { type: "apiKey", in: "header", name: "x-booking-token" },
    },
  },
  paths: {
    "/health": { get: operation("Database readiness") },
    "/activities": { get: operation("List active experiences") },
    "/venues": { get: operation("Read venue configuration") },
    "/content": { get: operation("Read pages, FAQs and policies") },
    "/config": {
      get: operation("Read public payment and guest configuration"),
    },
    "/availability/calendar": {
      get: {
        ...operation("Monthly date availability"),
        parameters: [
          {
            name: "month",
            in: "query",
            required: true,
            schema: { type: "string", pattern: "^\\d{4}-\\d{2}$" },
          },
        ],
      },
    },
    "/availability/slots": {
      get: {
        ...operation("Available IST timed sessions"),
        parameters: [
          {
            name: "date",
            in: "query",
            required: true,
            schema: { type: "string", format: "date" },
          },
        ],
      },
    },
    "/availability/quote": {
      post: operation(
        "Calculate authoritative activity pricing",
        false,
        holdSchema
          .pick({ activities: true, participantCount: true })
          .extend({ date: z.iso.date() }),
      ),
    },
    "/bookings/hold": {
      post: operation(
        "Atomically reserve capacity and create temporary hold",
        true,
        onlineHoldSchema,
      ),
    },
    "/bookings/my": { get: operation("Account booking history", true) },
    "/auth/register": {
      post: operation(
        "Create customer account",
        false,
        z.object({
          fullName: z.string(),
          phone: z.string(),
          rememberMe: z.boolean().optional(),
        }),
      ),
    },
    "/auth/login": {
      post: operation(
        "Issue HttpOnly access and refresh cookies",
        false,
        z.union([z.object({ fullName: z.string(), phone: z.string(), rememberMe: z.boolean().optional() }), z.object({ email: z.email(), password: z.string().min(5).max(100) })]),
      ),
    },
    "/auth/me": { get: operation("Current authenticated account", true) },
    "/auth/refresh": { post: operation("Rotate refresh session") },
    "/auth/logout": {
      post: operation("Revoke refresh session and clear cookies", true),
    },
    "/auth/forgot-password": {
      post: operation("Request reset email", false, z.object({ email: z.email() })),
    },
    "/auth/reset-password": {
      post: operation("Consume expiring reset token", false, z.object({ token: z.string(), password: z.string().min(5) })),
    },
    "/admin/dashboard": {
      get: operation("Read live revenue and booking metrics", true),
    },
    "/admin/activities": {
      get: operation("Paginated experiences", true),
      post: operation(
        "Create experience; superadmin or manager",
        true,
        activitySchema,
      ),
    },
    "/admin/schedule": {
      get: operation("Read scheduling configuration", true),
      post: operation("Create schedule configuration", true, settingsSchema),
    },
    "/admin/bookings/{id}/check-in": {
      post: {
        ...operation("Check in a confirmed, paid booking for today by ID", true),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      },
    },
    "/admin/bookings/{id}/mark-played": {
      post: {
        ...operation("Record completion for a checked-in booking", true),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      },
    },
  },
};
