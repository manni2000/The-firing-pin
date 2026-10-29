import type { IncomingMessage, ServerResponse } from "node:http";
import mongoose from "mongoose";

let connection: Promise<typeof mongoose> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  if ((req.method === "GET" || req.method === "HEAD") && pathname === "/") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(req.method === "HEAD" ? undefined : "Backend is running");
    return;
  }

  // Keep liveness independent of database availability and API configuration.
  const { app, logger } = await import("./app.js");
  const { env } = await import("./config.js");
  try {
    if (mongoose.connection.readyState !== 1) {
      connection ??= mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 10000,
      });
      await connection;
    }
  } catch (error) {
    connection = undefined;
    logger.error({ err: error }, "Cannot connect to MongoDB");
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: {
      code: "DATABASE_UNAVAILABLE",
      message: "The service is temporarily unavailable. Please try again shortly.",
    } }));
    return;
  }

  app(req, res);
}
