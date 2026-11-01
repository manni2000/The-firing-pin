import "dotenv/config";
import { z } from "zod";
export const env = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().default(4000),
    MONGODB_URI: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    FRONTEND_URL: z.url(),
    ADMIN_URL: z.url(),
    CORS_ORIGINS: z.string().default(""),
    PAYMENT_PROVIDER: z
      .enum(["disabled", "demo", "razorpay", "payu"])
      .default("disabled"),
    PAYMENT_MODE: z.enum(["test", "live"]).default("test"),
    PAYMENT_PUBLIC_KEY: z.string().default(""),
    PAYMENT_SECRET_KEY: z.string().default(""),
    PAYMENT_WEBHOOK_SECRET: z.string().default(""),
    PAYU_KEY: z.string().default(""),
    PAYU_SALT: z.string().default(""),
    PUBLIC_API_URL: z.union([z.url(), z.literal("")]).default(""),
    SMTP_HOST: z.string().default(""),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().default(""),
    SMTP_PASSWORD: z.string().default(""),
    EMAIL_FROM: z.string().default(""),
  })
  .parse(process.env);
if (
  env.NODE_ENV === "production" &&
  (env.PAYMENT_PROVIDER === "demo" ||
    env.JWT_ACCESS_SECRET.includes("replace-") ||
    env.JWT_REFRESH_SECRET.includes("replace-"))
)
  throw new Error("Unsafe production configuration");
