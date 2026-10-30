import type { IncomingMessage, ServerResponse } from "node:http";
import mongoose from "mongoose";
import { allowedOrigins } from "./cors.js";

let connection: Promise<typeof mongoose> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Expose-Headers", "Retry-After, RateLimit, RateLimit-Policy");
  }
  if (req.method === "OPTIONS") {
    res.statusCode = origin && !allowedOrigins.includes(origin) ? 403 : 204;
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Booking-Token");
    res.end();
    return;
  }
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  if ((req.method === "GET" || req.method === "HEAD") && pathname === "/") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(req.method === "HEAD" ? undefined : "Backend is running");
    return;
  }

  // Keep liveness independent of database availability and API configuration.
  let stage: "configuration" | "application" | "database" = "configuration";
  try {
    const { env } = await import("./config.js");
    stage = "application";
    const { app } = await import("./app.js");
    stage = "database";
    if (mongoose.connection.readyState !== 1) {
      connection ??= mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 10000,
      });
      await connection;
    }
    app(req, res);
  } catch (error) {
    connection = undefined;
    // Detailed startup failures are available in Vercel runtime logs only.
    console.error("Backend initialization failed", { stage, error });
    if (error instanceof mongoose.Error.MongooseServerSelectionError) {
      const { reason } = error as unknown as { reason?: { servers?: Map<string, {
        type?: string;
        error?: { name?: string; code?: string | number; cause?: { code?: string | number } };
      }> } };
      // Flatten the map so Vercel logs show each underlying network/TLS failure.
      console.error("MongoDB server diagnostics", JSON.stringify(
        [...(reason?.servers?.entries() ?? [])].map(([server, details]) => ({
          server,
          type: details.type,
          error: details.error?.name,
          code: details.error?.code,
          causeCode: details.error?.cause?.code,
        })),
      ));
    }
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Retry-After", "30");
    res.end(JSON.stringify({ error: {
      code: stage === "configuration" ? "CONFIGURATION_ERROR"
        : stage === "application" ? "APPLICATION_STARTUP_ERROR" : "DATABASE_UNAVAILABLE",
      message: "The service is temporarily unavailable. Please try again shortly.",
    } }));
    return;
  }
}
