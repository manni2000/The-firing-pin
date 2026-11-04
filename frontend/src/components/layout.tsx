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
import { calendarOptions, currentBookingMonth } from "@/lib/availability";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  ShieldCheck,
  Ticket,
  CircleUserRound,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { useBookingAvailability } from "@/lib/booking-availability";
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
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    function closeMenu(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        headerRef.current?.querySelector<HTMLButtonElement>(".mobile-menu")?.focus();
      }
    }
    if (menu) document.addEventListener("keydown", closeMenu);
    return () => document.removeEventListener("keydown", closeMenu);
  }, [menu]);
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
  const bookingAvailability = useBookingAvailability();
  const bookingOpen = useBooking((s) => s.open);
  const mobileBookingVisible = !["/login", "/register", "/forgot-password", "/reset-password", "/booking", "/checkout"].includes(path);
  const auth = useCurrentUser();
  const client = useQueryClient();
  useEffect(() => {
    if (!auth.data?.fullName) return;
    void client.prefetchQuery(calendarOptions(currentBookingMonth()));
    void import("./booking-dialog").catch(() => {
      // The dynamic component can retry loading when the customer opens it.
    });
  }, [auth.data?.fullName, client]);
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
          {auth.data.phone && <span className="account-panel-phone">{auth.data.phone}</span>}
          {auth.data.email && <span className="account-panel-email">{auth.data.email}</span>}
          <button type="button" onClick={logout}><LogOut size={15} aria-hidden="true" /> Log out</button>
        </div>
      </details>
    </>
  ) : auth.isPending ? (
    <span role="status" aria-live="polite">Checking account?</span>
  ) : auth.isError ? (
    <button type="button" className="header-login" onClick={() => auth.refetch()}>
      Retry account check
    </button>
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
            id="main-navigation"
            aria-label="Main navigation"
            className={menu ? "nav-links expanded" : "nav-links"}
          >
            {[
              ["/", "Home"],
              ["/gallery", "Gallery"],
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
            <Button disabled={bookingAvailability.disabled} onClick={() => { setMenu(false); show(); }}>
              {bookingAvailability.closed ? bookingAvailability.unavailableLabel : "Book Now"} <ArrowUpRight size={16} />
            </Button>
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle menu"
              aria-expanded={menu}
              aria-controls="main-navigation"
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
      <footer className={mobileBookingVisible ? "mobile-booking-space" : undefined}>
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
            <Link href="/gallery">Gallery</Link>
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
            <button disabled={bookingAvailability.disabled} onClick={show}>
              {bookingAvailability.closed ? bookingAvailability.unavailableLabel : "Step up to the line."} <ArrowUpRight />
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
      {mobileBookingVisible && !menu && !bookingOpen && (
        <div className="mobile-booking-bar">
          <span>Ready for your next session?</span>
          <Button disabled={bookingAvailability.disabled} onClick={show}>{bookingAvailability.closed ? bookingAvailability.unavailableLabel : "Book a Slot"} <ArrowRight size={18} aria-hidden="true" /></Button>
        </div>
      )}
      {bookingOpen && <BookingDialog />}
    </>
  );
}
