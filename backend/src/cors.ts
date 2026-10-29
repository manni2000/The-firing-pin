import { env } from "./config.js";

export const allowedOrigins = [...new Set([
  env.FRONTEND_URL,
  env.ADMIN_URL,
  ...env.CORS_ORIGINS.split(",").map(origin => origin.trim()).filter(Boolean),
  ...(env.NODE_ENV !== "production" ? [
    "http://localhost:3000", "http://localhost:3001",
    "http://127.0.0.1:3000", "http://127.0.0.1:3001",
  ] : []),
].map(origin => new URL(origin).origin))];
