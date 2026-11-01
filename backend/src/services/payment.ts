import { PayU } from "./payu.js";
import crypto from "node:crypto";
import { env } from "../config.js";
import { ApiError } from "./core.js";
export interface PaymentProvider {
  createOrder(amount: number, receipt: string): Promise<{ id: string }>;
  verifyPayment(orderId: string, paymentId: string, signature: string): boolean;
  verifyWebhook(body: Buffer, signature: string): boolean;
  fetchPayment(id: string): Promise<any>;
  initiateRefund(id: string, amount: number): Promise<any>;
  fetchRefundStatus(id: string): Promise<any>;
}
const equal = (a: string, b: string) =>
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
class Razorpay implements PaymentProvider {
  async request(path: string, body?: unknown) {
    const r = await fetch("https://api.razorpay.com/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(
            env.PAYMENT_PUBLIC_KEY + ":" + env.PAYMENT_SECRET_KEY,
          ).toString("base64"),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) throw new ApiError(502, "Payment provider request failed");
    return r.json() as Promise<any>;
  }
  createOrder(amount: number, receipt: string) {
    return this.request("orders", { amount, currency: "INR", receipt });
  }
  verifyPayment(orderId: string, paymentId: string, signature: string) {
    return equal(
      crypto
        .createHmac("sha256", env.PAYMENT_SECRET_KEY)
        .update(orderId + "|" + paymentId)
        .digest("hex"),
      signature,
    );
  }
  verifyWebhook(body: Buffer, signature: string) {
    return equal(
      crypto
        .createHmac("sha256", env.PAYMENT_WEBHOOK_SECRET)
        .update(body)
        .digest("hex"),
      signature,
    );
  }
  fetchPayment(id: string) {
    return this.request("payments/" + encodeURIComponent(id));
  }
  initiateRefund(id: string, amount: number) {
    return this.request("payments/" + encodeURIComponent(id) + "/refund", {
      amount,
    });
  }
  fetchRefundStatus(id: string) {
    return this.request("refunds/" + encodeURIComponent(id));
  }
}
export function paymentsEnabled() {
  return env.PAYMENT_PROVIDER === "payu"
    ? !!(env.PAYU_KEY && env.PAYU_SALT && env.PUBLIC_API_URL)
    : env.PAYMENT_PROVIDER === "razorpay" && !!(env.PAYMENT_PUBLIC_KEY && env.PAYMENT_SECRET_KEY && env.PAYMENT_WEBHOOK_SECRET);
}
export function provider(): PaymentProvider {
  if (env.PAYMENT_PROVIDER === "payu" && paymentsEnabled()) return new PayU();
  if (
    env.PAYMENT_PROVIDER !== "razorpay" ||
    !env.PAYMENT_PUBLIC_KEY ||
    !env.PAYMENT_SECRET_KEY ||
    !env.PAYMENT_WEBHOOK_SECRET
  )
    throw new ApiError(
      503,
      "Online payments are not configured. No payment has been collected.",
      "PAYMENTS_DISABLED",
    );
  return new Razorpay();
}
