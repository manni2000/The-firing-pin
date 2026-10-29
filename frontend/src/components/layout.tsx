"use client";
import { bookingSession } from "@/lib/booking-session";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/lib/auth";
import { api } from "@/lib/api";
import {
  ArrowUpRight,
  Menu,
  X,
  ShieldCheck,
  ArrowRight,
  Ticket,
  CircleUserRound,
  ChevronDown,
  LogOut,
  CreditCard,
} from "lucide-react";
import { useBooking } from "@/store/booking";
import { Button } from "./ui/button";
const BookingDialog = dynamic(() => import("./booking-dialog").then(module => module.BookingDialog), { ssr: false });
export function Logo({ showText = true }: { showText?: boolean }) {
  return (
    <Link href="/" className="logo" aria-label="The Firing Pin home">
      <Image className="brand-logo-image" src="/images/the-firing-pin-emblem.png" alt="The Firing Pin" width={104} height={78} priority />
      {showText && <span className="brand-wordmark">
        THE FIRING PIN<small>PRECISION. PASSION. PLAY.</small>
      </span>}
    </Link>
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [paymentNoticeOpen, setPaymentNoticeOpen] = useState(false);
  useEffect(() => {
    const key = "tfp-payment-notice-seen";
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "true");
      setPaymentNoticeOpen(true);
    } catch {
      // Keep the notice usable when browser storage is unavailable.
      setPaymentNoticeOpen(true);
    }
  }, []);
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    function closeOutsideAccount(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      headerRef.current?.querySelectorAll<HTMLDetailsElement>(".header-account[open]").forEach(account => {
        if (!account.contains(target)) account.open = false;
      });
    }
    document.addEventListener("pointerdown", closeOutsideAccount);
    return () => document.removeEventListener("pointerdown", closeOutsideAccount);
  }, []);
  const show = useBooking((s) => s.show);
  const bookingOpen = useBooking((s) => s.open);
  const auth = useCurrentUser();
  const client = useQueryClient();
  const [logoutError, setLogoutError] = useState("");
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      client.setQueryData(["current-user"], null);
      for (const key of ["my-bookings", "booking", "ticket"])
        client.removeQueries({ queryKey: [key] });
      bookingSession.removeItem("tfp-booking");
      useBooking.getState().resetBooking();
      setMenu(false);
      setLogoutError("");
      router.replace("/");
    } catch (e) {
      setLogoutError((e as Error).message);
    }
  }
  const accountLinks = auth.data?.fullName ? (
    <>
      <Link className="header-bookings" href="/my-bookings" onClick={() => setMenu(false)}><Ticket size={16} aria-hidden="true" /> My Bookings</Link>
      <details className="header-account" key={path} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
        <summary><CircleUserRound size={16} aria-hidden="true" /> Account <ChevronDown size={12} className="account-chevron" aria-hidden="true" /></summary>
        <div className="header-account-panel">
          <span className="account-panel-label">YOUR ACCOUNT</span>
          <strong>{auth.data.fullName}</strong>
          <span className="account-panel-email">{auth.data.email}</span>
          <button type="button" onClick={logout}><LogOut size={15} aria-hidden="true" /> Log out</button>
        </div>
      </details>
    </>
  ) : (
    <>
      <Link className="header-login" href="/login" onClick={() => setMenu(false)}>Log In</Link>
      <Link className="header-signup" href="/register" onClick={() => setMenu(false)}>Sign Up</Link>
    </>
  );
  return (
    <>
      <header className="header" ref={headerRef}>
        <div className="nav-inner">
          <Logo />
          <nav
            aria-label="Main navigation"
            className={menu ? "nav-links expanded" : "nav-links"}
          >
            {[
              ["/", "Home"],
              ["/experiences", "Experiences"],
              ["/about", "About"],
              ["/contact", "Contact"],
            ].map(([href, label]) => (
              <Link
                onClick={() => setMenu(false)}
                className={path === href ? "active" : ""}
                href={href}
                key={href}
              >
                {label}
              </Link>
            ))}
            <div className="mobile-account">
              {accountLinks}
            </div>
          </nav>
          <div className="nav-actions">
            <div className="account-links">{accountLinks}</div>
            <Button onClick={show}>
              Book Now <ArrowUpRight size={16} />
            </Button>
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {logoutError && (
        <p className="notice error" role="alert">
          {logoutError}
        </p>
      )}
      <main>{children}</main>
      {paymentNoticeOpen && (
        <aside className="payment-notice" role="status" aria-label="Online payment update">
          <span className="payment-notice-icon"><CreditCard size={20} aria-hidden="true" /></span>
          <div>
            <strong>Online payments coming soon</strong>
            <p>Online payments are currently unavailable. Thank you for your patience.</p>
          </div>
          <button type="button" className="payment-notice-close" aria-label="Dismiss payment notice" onClick={() => setPaymentNoticeOpen(false)}>
            <X size={18} aria-hidden="true" />
          </button>
        </aside>
      )}
      <footer>
        <div className="footer-top">
          <div>
            <Logo showText={false} />
            <p>
              A little focus. A lot of adrenaline.
              <br />
              Discover your next great experience.
            </p>
          </div>
          <div>
            <h4>Explore</h4>
            <Link href="/experiences">Our experiences</Link>
            <Link href="/about">About us</Link>
          </div>
          <div>
            <h4>Plan your visit</h4>
            <Link href="/faq">FAQs</Link>
            <Link href="/contact">
              Get in touch <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="footer-cta">
            <span className="eyebrow">MAKE YOUR NEXT SHOT COUNT</span>
            <button onClick={show}>
              Step up to the line. <ArrowUpRight />
            </button>
            <span>
              <ShieldCheck size={16} /> Supervised. Focused. Unforgettable.
            </span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} The Firing Pin. All rights reserved.
          </span>
          <div>
            <Link href="/privacy-policy">Privacy policy</Link>
            <Link href="/terms-and-conditions">Terms & conditions</Link>
            <Link href="/refund-policy">Refund policy</Link>
          </div>
          <span>Made for the moment.</span>
        </div>
      </footer>
      {!["/login", "/register", "/forgot-password", "/reset-password"].includes(
        path,
      ) && (
        <div className="mobile-book">
          <span>YOUR NEXT ADRENALINE FIX</span>
          <Button onClick={show}>
            Book a Slot <ArrowRight size={16} />
          </Button>
        </div>
      )}
      {bookingOpen && <BookingDialog />}
    </>
  );
}
