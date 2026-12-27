import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../src/models.js";

// Creates the admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD, or resets its
// password if it exists. Non-local databases require the --remote flag.
try {
  const input = z.object({
    SEED_ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
    SEED_ADMIN_PASSWORD: z.string().min(1).max(100),
    MONGODB_URI: z.string().min(1),
  }).parse(process.env);
  const local = /^mongodb:\/\/(?:[^@/]*@)?(?:127\.0\.0\.1|localhost)(?::\d+)?(?:[/?]|$)/.test(input.MONGODB_URI);
  if (!local && !process.argv.includes("--remote")) {
    throw new Error("MONGODB_URI is not a local database. To change the admin there, run: npm run seed:admin -- --remote");
  }
  await mongoose.connect(input.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await User.init();
  const result = await User.updateOne(
    { email: input.SEED_ADMIN_EMAIL },
    {
      $set: {
        passwordHash: await bcrypt.hash(input.SEED_ADMIN_PASSWORD, 12),
        role: "superadmin",
        isActive: true,
      },
      $setOnInsert: { fullName: "The Firing Pin Admin" },
      $unset: { refreshHash: 1, resetHash: 1, resetExpires: 1 },
      // Signs out existing sessions, as a normal password reset does.
      $inc: { tokenVersion: 1 },
    },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  console.log(`Admin ${result.upsertedCount ? "created" : "updated"} in the ${local ? "local" : "remote"} database: ${input.SEED_ADMIN_EMAIL}`);
} catch (error) {
  const message = error instanceof z.ZodError
    ? `Check these values in backend/.env: ${error.issues.map((issue) => issue.path.join(".")).join(", ")}`
    : error instanceof Error ? error.message : String(error);
  console.error("Admin provisioning failed:", message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
