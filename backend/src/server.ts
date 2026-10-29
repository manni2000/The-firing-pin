import mongoose from "mongoose";
import { app, logger } from "./app.js";
import { env } from "./config.js";
import { expireHolds, sendNotifications } from "./services/core.js";
try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
} catch (error) {
  const failure = error as { code?: number; codeName?: string; message?: string };
  const authenticationFailed = failure.code === 18 || failure.code === 8000 || /authentication failed|bad auth/i.test(failure.message ?? '');
  logger.error(authenticationFailed
    ? 'MongoDB rejected the configured database credentials. Check the Atlas database user/password and URL encoding in backend/.env (not your Atlas website login). For the persistent local development database, run npm run dev:database instead.'
    : 'Cannot connect to MongoDB. Check MONGODB_URI and database network access. For local development, run npm run dev:database.');
  await mongoose.disconnect();
  process.exit(1);
}
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
const server = app.listen(env.PORT, () =>
  logger.info({ port: env.PORT }, "The Firing Pin API listening"),
);
let running = false;
const timer = setInterval(async () => {
  if (running) return;
  running = true;
  try {
    await expireHolds();
    await sendNotifications();
  } catch (err) {
    logger.error({ err }, "Background job failed");
  } finally {
    running = false;
  }
}, 30000);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    clearInterval(timer);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  });
