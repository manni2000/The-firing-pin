"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Ticket,
  UserRound,
  CalendarDays,
  LoaderCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import { useCurrentUser } from "@/lib/auth";
import { getPlacement } from "@/lib/media";
import { useBooking } from "@/store/booking";
import { Button } from "./ui/button";

export function AuthExperience({ mode }: { mode: string }) {
  const login = mode === "login",
    signup = mode === "register",
    account = login || signup;
  const router = useRouter(),
    client = useQueryClient(),
    auth = useCurrentUser();
  const params = useSearchParams();
  const next = params.get("next");
  const destination =
    next && ["/booking", "/checkout", "/my-bookings"].includes(next)
      ? next
      : "/my-bookings";
  const start = params.get("start") === "1";
  const [visible, setVisible] = useState(false),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const redirected = useRef(false);
  const image = getPlacement("venue");
  function proceed() {
    if (redirected.current) return;
    redirected.current = true;
    if (start && destination === "/booking") useBooking.getState().show();
    router.replace(destination);
  }
  useEffect(() => {
    if (account && auth.data?.fullName) proceed();
  }, [account, auth.data?.fullName, destination, start]);
  const query =
    "?next=" + encodeURIComponent(destination) + (start ? "&start=1" : "");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const data: any = Object.fromEntries(form);
    if (account) data.rememberMe = form.has("rememberMe");
    if (mode === "reset-password")
      data.token = new URLSearchParams(location.search).get("token");
    try {
      if (account) await client.cancelQueries({ queryKey: ["current-user"] });
      const result = await api<any>("/auth/" + mode, {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (account) {
        client.setQueryData(["current-user"], result);
        client.invalidateQueries({ queryKey: ["my-bookings"] });
        proceed();
      } else
        setMessage(
          result.message ??
            "Your password has been updated. You can now sign in.",
        );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const title = signup
    ? "Your next great moment starts here."
    : login
      ? "Welcome back to your zone."
      : mode === "forgot-password"
        ? "Let’s get you back in."
        : "A fresh start. A sharper focus.";
  const heading = signup
    ? "Create your account"
    : login
      ? "Good to see you again."
      : mode === "forgot-password"
        ? "Forgot your password?"
        : "Set a new password";
  return (
    <section className="auth-scene">
      <div className="auth-frame">
        <aside className="auth-story">
          <Image
            src={image.url}
            alt={image.alt}
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 800px) 100vw, 50vw"
          />
          <div className="auth-story-shade" />
          <div className="auth-story-top">
            <Crosshair size={27} />
            <span>
              THE FIRING PIN<small>YOUR NEXT EXPERIENCE AWAITS</small>
            </span>
          </div>
          <div className="auth-story-copy">
            <span className="eyebrow">
              A LITTLE FOCUS. A LOT OF ADRENALINE.
            </span>
            <h1>{title}</h1>
            <p>
              One account. Every experience.
              <br /> Make room for something extraordinary.
            </p>
            <div className="auth-benefits">
              {[
                [Ticket, "All your tickets, in one place"],
                [CalendarDays, "Book your next visit in a few clicks"],
                [ShieldCheck, "A secure account. A seamless experience."],
              ].map(([Icon, text]) => {
                const I = Icon as typeof Ticket;
                return (
                  <div key={String(text)}>
                    <span>
                      <I size={17} />
                    </span>
                    {String(text)}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="auth-story-bottom">
            <span>PRECISION. PASSION. PLAY.</span>
            <small>ILLUSTRATIVE VENUE VISUAL</small>
          </div>
        </aside>
        <div className="auth-form-side">
          <Link href="/" className="auth-back">
            <ArrowLeft size={14} /> Back to the arena
          </Link>
          <div className="auth-form-content">
            {account && (
              <div className="auth-switch" aria-label="Account access">
                <Link
                  className={signup ? "selected" : ""}
                  href={"/register" + query}
                >
                  Sign up
                </Link>
                <Link
                  className={login ? "selected" : ""}
                  href={"/login" + query}
                >
                  Login
                </Link>
              </div>
            )}
            <span className="auth-form-kicker">
              {signup
                ? "YOUR FIRST STEP TO THE FIRING LINE"
                : login
                  ? "READY FOR YOUR NEXT EXPERIENCE?"
                  : "ACCOUNT RECOVERY"}
            </span>
            <h2>{heading}</h2>
            <p className="auth-form-description">
              {signup
                ? "Save your details, keep your tickets together, and make every visit effortless."
                : login
                  ? "Sign in to pick up where you left off. Your next great experience is waiting."
                  : mode === "forgot-password"
                    ? "Enter your account email and we will send you a password reset link."
                    : "Choose a new password with at least 5 characters."}
            </p>
            {account && (auth.isPending || auth.data?.fullName) ? (
              <div className="auth-loading" role="status">
                <LoaderCircle size={20} /> {auth.isPending?'Checking your account…':'Taking you straight to your experience…'}
              </div>
            ) : (
              <form className="premium-auth-form" onSubmit={submit}>
                {account && (
                  <div className="auth-field">
                    <label htmlFor="auth-name">Full name</label>
                    <div className="auth-input-wrap">
                      <UserRound size={17} />
                      <input
                        id="auth-name"
                        name="fullName"
                        autoComplete="name"
                        placeholder="Your full name"
                        minLength={2}
                        maxLength={100}
                        required
                      />
                    </div>
                  </div>
                )}
                {account && (
                  <div className="auth-field">
                    <label htmlFor="auth-phone">Phone number</label>
                    <div className="auth-input-wrap">
                      <Phone size={17} />
                      <input
                        id="auth-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="Your phone number"
                        minLength={7}
                        maxLength={20}
                        required
                      />
                    </div>
                  </div>
                )}
                {mode === "forgot-password" && (
                  <div className="auth-field">
                    <label htmlFor="auth-email">Email address</label>
                    <div className="auth-input-wrap">
                      <Mail size={17} />
                      <input
                        id="auth-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        required
                      />
                    </div>
                  </div>
                )}
                {mode === "reset-password" && (
                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="auth-password">Password</label>
                      {login && (
                        <Link href="/forgot-password">Forgot password?</Link>
                      )}
                    </div>
                    <div className="auth-input-wrap">
                      <LockKeyhole size={17} />
                      <input
                        id="auth-password"
                        name="password"
                        type={visible ? "text" : "password"}
                        autoComplete={
                          login ? "current-password" : "new-password"
                        }
                        placeholder={
                          login ? "Enter your password" : "Create a password"
                        }
                        minLength={5}
                        maxLength={100}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-describedby={
                          !login ? "password-requirement" : undefined
                        }
                      />
                      <button
                        type="button"
                        className="auth-eye"
                        aria-pressed={visible}
                        aria-label={visible ? "Hide password" : "Show password"}
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {!login && (
                      <p
                        id="password-requirement"
                        className={
                          "auth-password-help " +
                          (password.length >= 5 ? "satisfied" : "")
                        }
                      >
                        <Check size={12} /> At least 5 characters
                      </p>
                    )}
                  </div>
                )}
                {account && (
                  <label className="auth-remember">
                    <input type="checkbox" name="rememberMe" defaultChecked />
                    <span>Remember me on this device for 30 days</span>
                  </label>
                )}
                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}
                {message && (
                  <div className="notice" role="status">
                    {message}
                  </div>
                )}
                <Button type="submit" className="auth-submit" disabled={busy}>
                  {busy ? (
                    <>
                      <LoaderCircle size={16} /> Please wait…
                    </>
                  ) : (
                    <>
                      {signup
                        ? "Create account"
                        : login
                          ? "Sign in"
                          : mode === "forgot-password"
                            ? "Send reset link"
                            : "Update password"}
                      <ArrowRight size={17} />
                    </>
                  )}
                </Button>
                {signup && (
                  <p className="auth-legal">
                    By creating an account, you agree to our{" "}
                    <Link href="/terms-and-conditions">Terms & Conditions</Link>{" "}
                    and acknowledge our{" "}
                    <Link href="/privacy-policy">Privacy Policy</Link>.
                  </p>
                )}
              </form>
            )}
            <p className="auth-alternate">
              {signup ? (
                <>
                  Already have an account?{" "}
                  <Link href={"/login" + query}>
                    Login <ArrowUpRight size={12} />
                  </Link>
                </>
              ) : login ? (
                <>
                  New to The Firing Pin?{" "}
                  <Link href={"/register" + query}>
                    Create an account <ArrowUpRight size={12} />
                  </Link>
                </>
              ) : (
                <Link href={"/login" + query}>
                  Back to sign in <ArrowRight size={12} />
                </Link>
              )}
            </p>
            <div className="auth-reassurance">
              <ShieldCheck size={15} />
              <span>Secure sign-in. Your next experience, made simple.</span>
            </div>
          </div>
          <div className="auth-form-bottom">
            <span>FOCUS ON THE EXPERIENCE. WE’LL HANDLE THE DETAILS.</span>
            <Crosshair size={17} />
          </div>
        </div>
      </div>
    </section>
  );
}
