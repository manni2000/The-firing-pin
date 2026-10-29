export const allowedOrigins = [...new Set([
  "https://the-firing-pin-backend.vercel.app",
  "https://thefiringpin.in",
  "https://www.thefiringpin.in",
  "https://admin.thefiringpin.in/",
  process.env.FRONTEND_URL,
  process.env.ADMIN_URL,
  ...(process.env.CORS_ORIGINS ?? "").split(",").map(origin => origin.trim()),
  ...(process.env.NODE_ENV !== "production" ? [
    "http://localhost:3000", "http://localhost:3001",
    "http://127.0.0.1:3000", "http://127.0.0.1:3001",
  ] : []),
].filter((origin): origin is string => Boolean(origin)).flatMap(origin => {
  try { return [new URL(origin).origin]; } catch { return []; }
}))];
