import type { IncomingMessage, ServerResponse } from "node:http";
import mongoose from "mongoose";
import { app, logger } from "./app.js";
import { env } from "./config.js";

let connection: Promise<typeof mongoose> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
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
