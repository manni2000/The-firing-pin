import crypto from "node:crypto";
import { env } from "../config.js";
import { ApiError } from "./core.js";
import type { PaymentProvider } from "./payment.js";
export const sha512 = (value: string) => crypto.createHash("sha512").update(value).digest("hex");
export function payuResponseValid(fields: Record<string, string>) {
  if (fields.key !== env.PAYU_KEY || !/^[a-f0-9]{128}$/.test(fields.hash ?? "")) return false;
  const sequence = [env.PAYU_SALT, fields.status, "", "", "", "", "", fields.udf5 ?? "", fields.udf4 ?? "", fields.udf3 ?? "", fields.udf2 ?? "", fields.udf1 ?? "", fields.email, fields.firstname, fields.productinfo, fields.amount, fields.txnid, env.PAYU_KEY].join("|");
  const charges = fields.additionalCharges ?? fields.additional_charges;
  const expected = sha512(charges ? `${charges}|${sequence}` : sequence);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(fields.hash));
}
export class PayU implements PaymentProvider {
  async createOrder(_amount: number, _receipt: string) { return { id: crypto.randomBytes(20).toString("hex") }; }
  verifyPayment() { return false; }
  verifyWebhook() { return false; }
  checkout(txnid: string, amount: number, guest: { fullName: string; email?: string; phone: string }) {
    const callback = new URL("api/v1/payments/payu/callback", env.PUBLIC_API_URL.replace(/\/?$/, "/")).href;
    const fields: Record<string, string> = { key: env.PAYU_KEY, txnid, amount: (amount / 100).toFixed(2), productinfo: "The Firing Pin booking", firstname: guest.fullName, email: guest.email ?? "", phone: guest.phone, surl: callback, furl: callback, udf1: "", udf2: "", udf3: "", udf4: "", udf5: "" };
    fields.hash = sha512([fields.key, txnid, fields.amount, fields.productinfo, fields.firstname, fields.email, "", "", "", "", "", "", "", "", "", "", env.PAYU_SALT].join("|"));
    return { provider: "payu", action: env.PAYMENT_MODE === "live" ? "https://secure.payu.in/_payment" : "https://test.payu.in/_payment", fields };
  }
  async command(command: string, var1: string, extra: Record<string, string> = {}) {
    const response = await fetch(env.PAYMENT_MODE === "live" ? "https://info.payu.in/merchant/postservice.php?form=2" : "https://test.payu.in/merchant/postservice?form=2", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ key: env.PAYU_KEY, command, var1, hash: sha512([env.PAYU_KEY, command, var1, env.PAYU_SALT].join("|")), ...extra }), signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new ApiError(502, "PayU request failed");
    return response.json() as Promise<any>;
  }
  async fetchPayment(txnid: string) {
    const result = await this.command("verify_payment", txnid);
    const transaction = result.transaction_details?.[txnid];
    if (!transaction || String(result.status) !== "1") throw new ApiError(409, "Payment is not yet verified by PayU");
    return { id: String(transaction.mihpayid ?? ""), order_id: transaction.txnid, amount: Math.round(Number(transaction.amt) * 100), currency: "INR", status: transaction.status === "success" && transaction.unmappedstatus === "captured" ? "captured" : transaction.status };
  }
  async initiateRefund(id: string, amount: number) {
    const result = await this.command("cancel_refund_transaction", id, { var2: crypto.randomBytes(11).toString("hex"), var3: (amount / 100).toFixed(2) });
    if (String(result.status) !== "1" || !result.request_id) throw new ApiError(502, "PayU did not accept the refund. Check the gateway before retrying.");
    return { id: String(result.request_id), status: "pending" };
  }
  async fetchRefundStatus(id: string) {
    const result = await this.command("check_action_status", id);
    const detail = result.transaction_details?.[id];
    return { id, status: detail?.status === "success" && String(detail?.error_code) === "102" ? "processed" : "pending" };
  }
}
