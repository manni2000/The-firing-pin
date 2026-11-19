"use client";
import { useBookingAvailability } from "@/lib/booking-availability";
import { bookingSession } from "@/lib/booking-session";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, ArrowUpRight, CalendarDays, Plus, Minus, ShieldCheck } from "lucide-react";
import { api, money, time, dateLabel, type Activity } from "@/lib/api";
import { useBooking } from "@/store/booking";
import { Button } from "./ui/button";
import { activityImage, assetUrl, getPlacement } from "@/lib/media";
import { useCurrentUser } from "@/lib/auth";
function BookingBar() {
  const b = useBooking();
  return (
    <div className="booking-summary-bar">
      <CalendarDays size={22} />
      <div>
        <b>{dateLabel(b.date)}</b>
        <p>
          {time(b.slot.start)} – {time(b.slot.end)} IST · {b.participants}{" "}
          participant{b.participants > 1 ? "s" : ""}
        </p>
      </div>
      <Button variant="ghost" onClick={b.show}>
        Change date & time
      </Button>
    </div>
  );
}
function useQuote() {
  const b = useBooking();
  const activities = Object.entries(b.items)
    .filter(([, q]) => q > 0)
    .map(([activityId, quantity]) => ({ activityId, quantity }));
  return useQuery({
    queryKey: ["quote", b.items, b.date, b.participants],
    queryFn: () =>
      api<{
        activities: { activityId: string; name: string; price: number; quantity: number }[];
        subtotal: number;
        serviceCharge: number;
        tax: number;
        totalAmount: number;
        requiresMinimumAgeConfirmation: boolean;
      }>("/availability/quote", {
        method: "POST",
        body: JSON.stringify({
          activities,
          date: b.date,
          participantCount: b.participants,
        }),
      }),
    enabled: !!b.date && activities.length > 0,
  });
}
function OrderSummary({ checkout = false }: { checkout?: boolean }) {
  const b = useBooking();
  const availability = useBookingAvailability();
  const q = useQuote();
  const visual = getPlacement("booking");
  return (
    <aside className="panel order-summary">
      {visual && (
        <div className="booking-visual">
          <Image
            src={assetUrl(visual.url)}
            loading="eager"
            alt={visual.alt}
            fill
            sizes="(max-width: 800px) 100vw, 40vw"
          />
          <span>FIND YOUR FOCUS</span>
        </div>
      )}
      <span className="eyebrow">YOUR NEXT EXPERIENCE</span>
      <h2 style={{ marginTop: 10 }}>The good stuff, all together.</h2>
      {q.data?.activities.map((a) => (
        <div className="order-line" key={a.activityId}>
          <span>
            {a.name} × {a.quantity}
          </span>
          <span>{money(a.price * a.quantity)}</span>
        </div>
      ))}
      {!q.data && <p>Add an activity to see your order summary.</p>}
      {q.data && (
        <>
          <div className="order-line">
            <span>Subtotal <span style={{ color: "var(--accent)" }}>(Applied discount)</span></span>
            <span>{money(q.data.subtotal)}</span>
          </div>
          <div className="order-line">
            <span>Service charge</span>
            <span>{money(q.data.serviceCharge)}</span>
          </div>
          {q.data.tax > 0 && (
            <div className="order-line"><span>Tax</span><span>{money(q.data.tax)}</span></div>
          )}
          <div className="order-line total">
            <span>Total</span>
            <span>{money(q.data.totalAmount)}</span>
          </div>
        </>
      )}
      {q.isFetching && <p>Updating your quote…</p>}
      {q.isError && <p className="error">{q.error.message}</p>}
      {!checkout && <p>Players under 12 can book Gel Blaster online. Bookings that include Airsoft or other activities require all players to be 12 or older.</p>}
      {!checkout && (
        <Button asChild disabled={!q.data || availability.disabled || availability.dateClosed(b.date)}>
          {q.data && !availability.disabled && !availability.dateClosed(b.date) ? (
            <Link href="/checkout">
              Continue to checkout <ArrowRight size={16} />
            </Link>
          ) : (
            <span>{availability.closed ? availability.unavailableLabel : availability.dateClosed(b.date) ? "Choose an open booking day" : "Select an activity"}</span>
          )}
        </Button>
      )}
      <p>
        <ShieldCheck
          size={14}
          style={{
            display: "inline",
            verticalAlign: "middle",
            color: "var(--accent)",
          }}
        />{" "}
        Prices and availability are verified by the booking service before
        payment.
      </p>
    </aside>
  );
}
export function ActivitySelection() {
  const b = useBooking();
  const { data, isError } = useQuery({
    queryKey: ["activities"],
    queryFn: () => api<Activity[]>("/activities"),
  });
  if (!b.slot) return <ChooseSession />;
  return (
    <>
      <BookingBar />
      <div className="booking-layout">
        <div className="panel">
          <h2>What’s your challenge?</h2>
          <p className="small">
            Choose one or more activities. All sessions include a safety
            briefing.
          </p>
          {data?.map((a, i) => (
            <div className="activity-row" key={a._id}>
              <div className="activity-thumb">
                <Image
                  src={activityImage(a).src}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  alt={activityImage(a).alt}
                  fill
                  sizes="100px"
                />
              </div>
              <div className="activity-row-info">
                <h3>{a.name}</h3>
                <p>
                  {a.durationMinutes} min · {a.allowsPlayersUnder12 ? "Under 12 welcome" : "Ages 12+"}
                </p>
                <b>From {money(a.basePrice)}</b>
              </div>
              <div className="stepper">
                <button
                  disabled={!b.items[a._id]}
                  onClick={() => b.setItem(a._id, (b.items[a._id] ?? 0) - 1)}
                  aria-label={"Remove " + a.name}
                >
                  <Minus size={14} />
                </button>
                <b>{b.items[a._id] ?? 0}</b>
                <button
                  disabled={(b.items[a._id] ?? 0) >= 20}
                  onClick={() => b.setItem(a._id, (b.items[a._id] ?? 0) + 1)}
                  aria-label={"Add " + a.name}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          ))}
          {isError && (
            <p className="error">
              Unable to load activities. Please try again.
            </p>
          )}
        </div>
        <OrderSummary />
      </div>
    </>
  );
}
export function ChooseSession() {
  const availability = useBookingAvailability();
  const show = useBooking((s) => s.show);
  return (
    <div className="empty">
      <CalendarDays
        size={40}
        style={{ color: "var(--accent)", margin: "0 auto 20px" }}
      />
      <h2>First, pick your moment.</h2>
      <p>Choose a date and available time before selecting your experiences.</p>
      <Button disabled={availability.disabled} onClick={show}>
        Choose a session <ArrowRight size={16} />
      </Button>
    </div>
  );
}
const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name"),
  phone: z
    .string()
    .regex(/^(\+91)?[6-9]\d{9}$/, "Enter a valid Indian mobile number"),
  instructions: z.string().max(1000),
  acceptTerms: z.boolean().refine(Boolean, "Please accept the booking terms"),
  confirmsMinimumAge: z.boolean(),
  marketingConsent: z.boolean(),
});
export function Checkout() {
  const availability = useBookingAvailability();
  const quote = useQuote();
  const requiresMinimumAgeConfirmation = quote.data?.requiresMinimumAgeConfirmation !== false;
  const queryClient = useQueryClient();
  const b = useBooking();
  const auth = useCurrentUser();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hold, setHold] = useState<any>(null);
  const config = availability;
  const form = useForm<z.infer<typeof checkoutSchema>>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      instructions: "",
      acceptTerms: false,
      confirmsMinimumAge: false,
      marketingConsent: false,
    },
  });
  useEffect(() => {
    if (auth.data) {
      if (!form.getValues("fullName"))
        form.setValue("fullName", auth.data.fullName);
      if (!form.getValues("phone") && auth.data.phone)
        form.setValue("phone", auth.data.phone);
    }
  }, [auth.data, form]);
  if (!b.slot) return <ChooseSession />;
  async function pay(input: z.infer<typeof checkoutSchema>) {
    if (requiresMinimumAgeConfirmation && !input.confirmsMinimumAge) {
      form.setError("confirmsMinimumAge", { message: "Confirm that every player is at least 12 years old" });
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (availability.disabled || availability.dateClosed(b.date)) throw new Error("Bookings are closed for this date. Please choose another session.");
      if (!config.data?.paymentEnabled)
        throw new Error(
          "We couldn?t connect to online checkout. Please refresh and try again.",
        );
      let h = hold;
      if (!h) {
        if (auth.data) await api("/auth/me");
        h = await api<any>("/bookings/hold", {
          method: "POST",
          body: JSON.stringify({
            slotId: b.slot._id,
            participantCount: b.participants,
            activities: Object.entries(b.items)
              .filter(([, q]) => q > 0)
              .map(([activityId, quantity]) => ({ activityId, quantity })),
            guestDetails: {
              fullName: input.fullName,
              phone: input.phone,
            },
            instructions: input.instructions,
            acceptTerms: input.acceptTerms,
            confirmsMinimumAge: input.confirmsMinimumAge,
            marketingConsent: input.marketingConsent,
            requestKey: crypto.randomUUID(),
          }),
        });
        queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
        setHold(h);
        bookingSession.setItem("tfp-booking", JSON.stringify(h));
      }
      const headers = { "x-booking-token": h.accessToken };
      const order = await api<any>(`/bookings/${h.booking._id}/checkout`, {
        method: "POST",
        headers,
        body: "{}",
      });
      if (order.provider === "payu") {
        const form = document.createElement("form");
        form.method = "POST";
        form.action = order.action;
        for (const [name, value] of Object.entries(order.fields)) {
          const field = document.createElement("input");
          field.type = "hidden";
          field.name = name;
          field.value = String(value);
          form.appendChild(field);
        }
        document.body.appendChild(form);
        form.submit();
        return;
      }
      await new Promise<void>((resolve, reject) => {
        if ((window as any).Razorpay) return resolve();
        const s = document.createElement("script");
        s.src = "https://checkout.razorpay.com/v1/checkout.js";
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("Payment checkout could not load"));
        document.body.append(s);
      });
      const checkout = new (window as any).Razorpay({
        key: order.key,
        order_id: order.orderId,
        amount: order.amount,
        currency: "INR",
        name: "The Firing Pin",
        prefill: {
          name: input.fullName,
          contact: input.phone,
        },
        theme: { color: "#d6ad60" },
        handler: async (response: any) => {
          try {
            await api(`/bookings/${h.booking._id}/verify-payment`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });
            queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
            router.push("/booking/success");
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      checkout.on("payment.failed", (response: any) => {
        setError(
          response.error?.description ?? "Payment failed. Please try again.",
        );
        setBusy(false);
      });
      checkout.open();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <BookingBar />
      <div className="checkout-layout">
        <form className="panel" onSubmit={form.handleSubmit(pay)}>
          <h2>Your details</h2>
          {availability.dateClosed(b.date) && <p className="notice" role="status">Bookings are closed for this date. Please choose an available session.</p>}
          {!auth.data && (
            <p className="small" style={{ marginBottom: 20 }}>
              Have an account?{" "}
              <Link href="/login?next=/checkout" className="text-link">
                Login
              </Link>{" "}
              or{" "}
              <Link href="/register?next=/checkout" className="text-link">
                sign up
              </Link>{" "}
              to keep this and future bookings in your history.
            </p>
          )}
          <div className="form-grid">
            {[
              ["fullName", "Full name", "text"],
              ["phone", "Mobile number", "tel"],
            ].map(([key, label, type]) => (
              <label
                className="field full"
                key={key}
              >
                {label}
                <input
                  {...form.register(key as "fullName")}
                  type={type}
                  autoComplete={
                    key === "fullName" ? "name" : "tel"
                  }
                  placeholder={
                    key === "phone" ? "+91 or 10-digit mobile" : label
                  }
                />
                {form.formState.errors[key as "fullName"] && (
                  <span className="error">
                    {form.formState.errors[key as "fullName"]?.message}
                  </span>
                )}
              </label>
            ))}
          </div>
          <label className="field">
            Special instructions (optional)
            <textarea
              {...form.register("instructions")}
              placeholder="Anything you’d like us to know?"
            />
          </label>
          <div className="notice">
            <strong>Important booking note</strong>
            <p>Players under 12 can book Gel Blaster online when an adult makes the booking. If your booking includes Airsoft or other activities, every player must be at least 12. For other options for players under 12, visit our office at Seven Kingdom.</p>
          </div>
          {requiresMinimumAgeConfirmation && (
            <>
              <label className="checkbox">
                <input type="checkbox" {...form.register("confirmsMinimumAge")} aria-describedby={form.formState.errors.confirmsMinimumAge ? "minimum-age-error" : undefined} />
                <span>I confirm every player in this booking is at least 12 years old.</span>
              </label>
              {form.formState.errors.confirmsMinimumAge && (
                <p id="minimum-age-error" className="error small" role="alert">{form.formState.errors.confirmsMinimumAge.message}</p>
              )}
            </>
          )}
          <label className="checkbox">
            <input type="checkbox" {...form.register("acceptTerms")} />
            <span>
              I accept the{" "}
              <Link href="/terms-and-conditions">Terms & Conditions</Link>,{" "}
              safety requirements in those terms, and{" "}
              <Link href="/refund-policy">Refund Policy</Link>. I understand
              that completed payments are non-refundable for customer
              cancellations, subject to applicable law.
            </span>
          </label>
          {form.formState.errors.acceptTerms && (
            <p className="error small">
              {form.formState.errors.acceptTerms.message}
            </p>
          )}
          <div className="notice" role="status">
            {config.isPending
              ? "Loading secure checkout?"
              : config.data?.paymentEnabled
                ? "Book online and pay securely. Your booking is confirmed after payment verification."
                : "We couldn?t connect to online checkout. Please refresh and try again."}
          </div>
          {error && (
            <p role="alert" className="notice error" style={{ marginTop: 20 }}>
              {error}
            </p>
          )}
          <Button
            type="submit"
            disabled={busy || availability.disabled || availability.dateClosed(b.date) || !config.data?.paymentEnabled || !quote.data}
            style={{ width: "100%", marginTop: 25 }}
          >
            {busy ? "Securing your experience…" : "Pay securely & book"}{" "}
            <ShieldCheck size={17} />
          </Button>
        </form>
        <OrderSummary checkout />
      </div>
    </>
  );
}

