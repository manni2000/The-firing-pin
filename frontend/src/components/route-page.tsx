"use client";
import { bookingSession } from "@/lib/booking-session";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock,
  Plus,
  Minus,
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  UserRound,
  X,
  Download,
} from "lucide-react";
import { api, API, money, time, dateLabel, ApiError } from "@/lib/api";
import { useBookingAvailability } from "@/lib/booking-availability";
import { useBooking } from "@/store/booking";
import { MediaGallery } from "./media-gallery";
import { EquipmentShowcase } from "./equipment-showcase";
import { Button } from "./ui/button";
import { assetUrl, getPlacement } from "@/lib/media";
import { rangePhoto } from "@/lib/venue-media";
import { useCurrentUser } from "@/lib/auth";
import { BookingAccess } from "./booking-access";
const AuthExperience = dynamic(() => import("./auth-experience").then(module => module.AuthExperience));
const ActivitySelection = dynamic(() => import("./booking-experience").then(module => module.ActivitySelection), { loading: () => <p role="status">Loading experiences…</p> });
const Checkout = dynamic(() => import("./booking-experience").then(module => module.Checkout), { loading: () => <p role="status">Loading checkout…</p> });
const ChooseSession = dynamic(() => import("./booking-experience").then(module => module.ChooseSession));
import { LegalCenter, policyLinks } from "./legal-center";
import { venueContact } from "@/lib/venue-contact";
import { faqsFor } from "@/lib/faqs";
const AboutPage = dynamic(() => import("./about-story").then(module => module.AboutPage));
const titles: Record<string, [string, string]> = {
  "/gallery": [
    "Inside The Firing Pin",
    "See the range in photos and videos, then explore the equipment on offer.",
  ],
  "/venue": [
    "Welcome to your new zone.",
    "A space to switch off the noise and turn up your focus.",
  ],
  "/about": ["Built for the moment.", "The story behind The Firing Pin."],
  "/contact": [
    "Let’s talk.",
    "Bookings, group visits, or a quick question. We’re here to help.",
  ],
  "/faq": [
    "Good questions. Straight answers.",
    "Everything you need to know before your visit.",
  ],
  "/booking": [
    "Choose your experience.",
    "A little precision. A little adrenaline. Make the session yours.",
  ],
  "/checkout": [
    "You’re one step from the line.",
    "Review your experience and complete your booking securely.",
  ],
  "/my-bookings": [
    "Your next great moment.",
    "Manage your bookings and find your tickets.",
  ],
  "/login": ["Welcome back.", "Sign in to view your experiences and tickets."],
  "/register": [
    "Make it your moment.",
    "Create an account to keep all your experiences in one place.",
  ],
  "/forgot-password": [
    "Let’s get you back in.",
    "Enter your email to request a password reset link.",
  ],
  "/reset-password": [
    "A fresh start.",
    "Choose a new password with at least 5 characters.",
  ],
  "/privacy-policy": ["Privacy policy", "How we handle your information."],
  "/terms-and-conditions": [
    "Terms & conditions",
    "Please read before making a booking.",
  ],
  "/refund-policy": ["Refund policy", "Cancellation and refund information."],
  "/safety-guidelines": [
    "Safety comes first.",
    "A great experience starts with a safe one.",
  ],
  "/booking/success": [
    "Your experience awaits.",
    "Your reservation and payment status.",
  ],
  "/booking/failed": [
    "Let’s try that again.",
    "No confirmation has been issued. Please check your booking before attempting another payment.",
  ],
};
export function RoutePage({ path }: { path: string }) {
  if (path === "/about") return <AboutPage />;
  if (policyLinks.some(([slug]) => path === `/${slug}`)) return <LegalCenter path={path} />;
  if (
    ["/login", "/register", "/forgot-password", "/reset-password"].includes(
      path,
    )
  )
    return <AuthExperience key={path} mode={path.slice(1)} />;
  const title =
    titles[path] ??
    (path.startsWith("/my-bookings/")
      ? ["Your booking", "Your session details and ticket."]
      : ["Page not found", "We couldn’t find that page."]);
  return (
    <>
      <section className={path === "/contact" ? "page-intro contact-intro" : "page-intro"}>
        <div className="container">
          <span className="eyebrow">
            THE FIRING PIN /{" "}
            {path.split("/")[1]?.replaceAll("-", " ").toUpperCase()}
          </span>
          <h1>{title[0]}</h1>
          <p>{title[1]}</p>
        </div>
      </section>
      <section className="page-body container">
        {path === "/gallery" ? (
          <>
            <nav className="gallery-nav" aria-label="Gallery sections">
              <a href="#gallery-media">Photos and videos</a>
              <a href="#gallery-equipment">Equipment</a>
            </nav>
            <MediaGallery />
            <EquipmentShowcase id="gallery-equipment" className="venue-media gallery-section" title="Equipment showcase" />
          </>
        ) : path === "/booking" ? (
          <BookingAccess destination="/booking">
            <ActivitySelection />
          </BookingAccess>
        ) : path === "/checkout" ? (
          <BookingAccess destination="/checkout">
            <Checkout />
          </BookingAccess>
        ) : path === "/venue" || path === "/contact" ? (
          <Venue contact={path === "/contact"} />
        ) : path === "/my-bookings" ? (
          <Bookings />
        ) : path.startsWith("/my-bookings/") ? (
          <BookingDetail id={path.split("/")[2]} />
        ) : path === "/booking/success" ? (
          <Success />
        ) : path === "/booking/failed" ? (
          <div className="empty">
            <p>
              View your bookings to check the latest payment status, or choose a
              new session.
            </p>
            <Button asChild>
              <Link href="/my-bookings">View my bookings</Link>
            </Button>
          </div>
        ) : titles[path] ? (
          <ContentPage path={path} />
        ) : (
          <div className="empty">
            <Button asChild>
              <Link href="/">Back to home</Link>
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
function ContentPage({ path }: { path: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["content"],
    queryFn: () => api<any[]>("/content"),
  });
  if (path === "/faq")
    return (
      <div className="faq-page-layout">
      <div className="faq-list prose">
        {faqsFor(data).map((c) => (
            <details key={c._id}>
              <summary>
                {c.title}
                <span className="plus-icon">+</span>
              </summary>
              <p>{c.body}</p>
            </details>
          ))}
      </div>
      <figure className="faq-equipment-visual">
        <Image
          src="/images/gel-pistol.webp"
          loading="eager"
          fetchPriority="high"
          alt="Illustrative gel blaster pistol with an orange safety tip, protective goggles and gel beads in a padded equipment case"
          width={1536}
          height={1024}
          sizes="(max-width: 800px) calc(100vw - 40px), 40vw"
          className="faq-equipment-image"
        />
      </figure>
      </div>
    );
  const content = data?.find((c) => c.slug === path.slice(1));
  return (
    <article className="prose">
      {isLoading ? (
        <div className="skeleton" />
      ) : content ? (
        <>
          <p className="eyebrow">
            {content.kind === "legal"
              ? "DRAFT — BUSINESS APPROVAL REQUIRED"
              : ""}
          </p>
          <p>{content.body}</p>
        </>
      ) : (
        <p>
          Information is being prepared by the venue. Please check back before
          booking.
        </p>
      )}
    </article>
  );
}
function Venue({ contact }: { contact: boolean }) {
  const visual = getPlacement("venue");
  const { data } = useQuery({
    queryKey: ["venue"],
    queryFn: () => api<any[]>("/venues"),
  });
  const show = useBooking((s) => s.show);
  const bookingAvailability = useBookingAvailability();
  const v = data?.[0];
  if (contact) {
    const address = v?.address || venueContact.address;
    const phone = v?.contact || venueContact.phone;
    const email = v?.email || venueContact.email;
    const person = v?.contactPerson || venueContact.person;
    const directions = v?.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    return <div className="contact-studio">
      <figure className="contact-studio-visual">
        <div className="contact-photo-frame">
          <Image src={rangePhoto.url} alt={rangePhoto.alt} fill sizes="(max-width: 850px) 100vw, 45vw" />
        </div>
        <figcaption>
          <strong>The Firing Pin</strong>
          <span className="contact-city"><MapPin size={14} aria-hidden="true" /> Siliguri, West Bengal</span>
        </figcaption>
      </figure>
      <div className="contact-studio-information">
        <div className="contact-studio-heading"><span className="eyebrow">CONTACT & DIRECTIONS</span><h2>Plan your visit.</h2><p>Get in touch with our team or find your way to the arena.</p></div>
        <div className="contact-action-list">
          <a className="contact-action" href={`tel:${phone}`}><span className="contact-icon"><Phone size={20} /></span><span className="contact-action-copy"><span>CALL US</span><strong>{phone === '+919932184979' ? '+91 99321 84979' : phone}</strong></span><ArrowUpRight size={19} className="contact-action-arrow" /></a>
          <a className="contact-action" href={`mailto:${email}`}><span className="contact-icon"><Mail size={20} /></span><span className="contact-action-copy"><span>EMAIL US</span><strong>{email}</strong></span><ArrowUpRight size={19} className="contact-action-arrow" /></a>
          <div className="contact-action contact-person"><span className="contact-icon"><UserRound size={20} /></span><span className="contact-action-copy"><span>YOUR CONTACT</span><strong>{person}</strong></span></div>
        </div>
        <div className="contact-location"><span className="contact-icon"><MapPin size={20} /></span><div><span className="contact-location-label">VISIT THE ARENA</span><address>{address}</address><a href={directions} target="_blank" rel="noreferrer" className="btn btn-primary contact-directions">Get directions <ArrowUpRight size={17} /></a></div></div>
      </div>
    </div>;
  }
  return (
    <>
      <div className="venue-photo">
        <Image src={assetUrl(visual.url)} fill sizes="100vw" alt={visual.alt} loading="eager" fetchPriority="high" />
        <span className="photo-caption">
          {visual?.illustrative !== false
            ? "ILLUSTRATIVE VISUAL — NOT THE ACTUAL THE FIRING PIN VENUE"
            : "THE FIRING PIN"}
        </span>
      </div>
      <div className={contact ? "info-grid contact-info-grid" : "info-grid"}>
        <div className="panel">
          <span className="eyebrow">
            {contact ? "LET’S TALK" : "THE ARENA"}
          </span>
          <h2 style={{ marginTop: 12 }}>{v?.name ?? "The Firing Pin"}</h2>
          {contact ? <dl className="contact-details">
            <div className="contact-address"><dt><MapPin size={18} /> Location</dt><dd>{v?.address || venueContact.address}</dd></div>
            <div><dt><Phone size={18} /> Contact number</dt><dd><a href={`tel:${v?.contact || venueContact.phone}`}>{v?.contact || venueContact.phone}</a></dd></div>
            <div><dt><Mail size={18} /> Email</dt><dd><a href={`mailto:${v?.email || venueContact.email}`}>{v?.email || venueContact.email}</a></dd></div>
            <div><dt><UserRound size={18} /> Contact person</dt><dd>{v?.contactPerson || venueContact.person}</dd></div>
          </dl> : <>
          <p>
            {v?.description ??
              "Discover your focus through supervised target shooting experiences."}
          </p>
          <p style={{ marginTop: 22, fontSize: 12 }}>
            <MapPin
              size={15}
              style={{ display: "inline", verticalAlign: "middle" }}
            />{" "}
            {v?.address ||
              "Venue address will be announced before bookings open."}
          </p>
          {v?.contact && (
            <p style={{ marginTop: 15 }}>
              <a href={"tel:" + v.contact}>{v.contact}</a>
            </p>
          )}
          {v?.email && (
            <p style={{ marginTop: 15 }}>
              <a href={"mailto:" + v.email}>{v.email}</a>
            </p>
          )}
          {v?.mapUrl && (
            <Button asChild variant="outline" style={{ marginTop: 20 }}>
              <a href={v.mapUrl} target="_blank" rel="noreferrer">
                Get directions <ArrowUpRight size={16} />
              </a>
            </Button>
          )}
          </>}
          {contact && <Button asChild variant="outline" style={{ marginTop: 24 }}><a href={v?.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v?.address || venueContact.address)}`} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={16} /></a></Button>}
        </div>
        {!contact && <div className="panel">
          <h2>Know before you go.</h2>
          {(
            v?.facilities ?? [
              "Instructor-supervised sessions",
              "Safety briefing before every session",
              "Protective equipment provided",
            ]
          ).map((f: string) => (
            <p key={f} style={{ fontSize: 12, marginBottom: 13 }}>
              ✓ {f}
            </p>
          ))}
          <p className="small">
            Opening hours, parking details, and arrival instructions will be
            confirmed by the venue. Individual booking times appear in the
            booking calendar.
          </p>
          <Button disabled={bookingAvailability.disabled} onClick={show} style={{ marginTop: 25 }}>
            Find a session <ArrowRight size={17} />
          </Button>
        </div>}
      </div>
    </>
  );
}
function Bookings() {
  const q = useQuery({
    queryKey: ["my-bookings"],
    queryFn: () => api<any[]>("/bookings/my"),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: query => query.state.data?.some(booking => booking.bookingStatus === "hold" && booking.paymentStatus !== "paid") ? 5000 : false,
  });
  if (q.isLoading) return <div className="skeleton" />;
  if (q.isError)
    return (
      <div className="empty">
        <h2>{q.error instanceof ApiError && q.error.status === 401 ? "Sign in to view your bookings" : "Your bookings could not load"}</h2>
        <p>Your saved bookings remain in your account.</p>
        {q.error instanceof ApiError && q.error.status === 401 ? (
          <Button asChild><Link href="/login?next=/my-bookings">Sign in <ArrowRight size={16} /></Link></Button>
        ) : (
          <Button onClick={() => q.refetch()}>Try again</Button>
        )}
      </div>
    );
  return (
    <div className="booking-list">
      {q.data?.map((b) => (
        <Link href={"/my-bookings/" + b._id} className="panel booking-card" key={b._id}>
          <div className="booking-card-session">
            <h3>{b.bookingNumber}</h3>
            <p>
              {dateLabel(b.date)} ·{" "}
              {b.slotId?.start ? time(b.slotId.start) : ""}
            </p>
          </div>
          <div className="booking-card-details">
            <ul className="booking-card-activities">
              {b.activities?.map((activity: any, index: number) => (
                <li key={index}>{activity.name} &times; {activity.quantity}</li>
              ))}
            </ul>
            <p>{b.participantCount} participant{b.participantCount === 1 ? "" : "s"}</p>
            <p>Payment: {b.paymentStatus.replaceAll("_", " ")}</p>
          </div>
          <div className="booking-card-summary">
            <span className="status">{b.bookingStatus.replaceAll("_", " ")}</span>
            <b>{money(b.totalAmount)}</b>
            <ArrowUpRight aria-hidden="true" />
          </div>
        </Link>
      ))}
      {q.data?.length === 0 && <ChooseSession />}
    </div>
  );
}
function Success() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const bookingId = new URLSearchParams(window.location.search).get("bookingId");
    if (bookingId && /^[a-f0-9]{24}$/i.test(bookingId)) {
      setId(bookingId);
      return;
    }
    try {
      const saved = bookingSession.getItem("tfp-booking");
      if (saved) setId(JSON.parse(saved).booking._id);
    } catch {
      // The customer can still recover saved bookings from their account.
    }
  }, []);
  return id ? (
    <BookingDetail id={id} />
  ) : (
    <div className="empty">
      <p>No booking is selected. Sign in to view your booking history.</p>
      <Button asChild>
        <Link href="/my-bookings">My bookings</Link>
      </Button>
    </div>
  );
}
function BookingDetail({ id }: { id: string }) {
  const resetBooking = useBooking((s) => s.resetBooking);
  const showBooking = useBooking((s) => s.show);
  const bookingAvailability = useBookingAvailability();
  const [access, setAccess] = useState<string | undefined>(undefined);
  useEffect(() => {
    const saved = bookingSession.getItem("tfp-booking");
    if (saved) {
      const s = JSON.parse(saved);
      if (s.booking._id === id) setAccess(s.accessToken);
      else setAccess("");
    } else setAccess("");
  }, [id]);
  const headers: Record<string, string> = access
    ? { "x-booking-token": access }
    : {};
  const q = useQuery({
    queryKey: ["booking", id, access],
    queryFn: () => api<any>("/bookings/" + id, { headers }),
    enabled: access !== undefined,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: query => query.state.data?.bookingStatus === "hold" ? 5000 : false,
  });
  useEffect(() => {
    if (q.data?.bookingStatus !== "confirmed") return;
    const raw = bookingSession.getItem("tfp-booking");
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      if (saved.booking?._id === id && !saved.completed) {
        resetBooking();
        bookingSession.setItem(
          "tfp-booking",
          JSON.stringify({ ...saved, completed: true }),
        );
      }
    } catch {
      /* An invalid saved draft must not prevent viewing a verified booking. */
    }
  }, [q.data?.bookingStatus, id, resetBooking]);
  const ticket = useQuery({
    queryKey: ["ticket", id, access],
    queryFn: () => api<any>("/tickets/" + id, { headers }),
    enabled: q.data?.bookingStatus === "confirmed" && access !== undefined,
  });
  const [error, setError] = useState("");
  async function download() {
    try {
      const r = await fetch(API + "/tickets/" + id + "/download", {
        credentials: "include",
        headers,
      });
      if (!r.ok) throw new Error("Unable to download ticket");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = q.data.bookingNumber + ".pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (q.isLoading) return <div className="skeleton" />;
  if (q.isError) return <p className="notice error">{q.error.message}</p>;
  const b = q.data;
  if (!b) return null;
  return (
    <div className="panel success-panel">
      {b.bookingStatus === "confirmed" && b.paymentStatus === "paid" ? (
        <span role="img" aria-label="Celebration" style={{ fontSize: 50 }}>{"\u{1F389}"}</span>
      ) : (
        <Clock size={50} />
      )}
      <span className="eyebrow">{b.bookingNumber}</span>
      <h2 style={{ margin: "15px 0" }}>
        {b.bookingStatus === "confirmed" && b.paymentStatus === "paid"
          ? "Booking successful!"
          : "Booking status: " + b.bookingStatus.replaceAll("_", " ")}
      </h2>
      <p style={{ marginBottom: 25 }}>
        Payment: {b.paymentStatus}.{" "}
        {b.bookingStatus === "payment_review"
          ? "Your payment arrived after the reservation expired. The venue must reconcile your booking."
          : ""}
      </p>
      <div className="order-line">
        <span>Guest</span>
        <b>{b.guestDetails.fullName}</b>
      </div>
      {b.guestDetails.email && <div className="order-line"><span>Email</span><b>{b.guestDetails.email}</b></div>}
      <div className="order-line"><span>Phone</span><b>{b.guestDetails.phone}</b></div>
      <div className="order-line">
        <span>Your moment</span>
        <b>
          {dateLabel(b.date)} · {time(b.slotId.start)}
        </b>
      </div>
      <div className="order-line">
        <span>Participants</span>
        <b>{b.participantCount}</b>
      </div>
      {b.activities.map((a: any) => (
        <div className="order-line" key={a._id}>
          <span>
            {a.name} × {a.quantity}
          </span>
          <b>{money(a.price * a.quantity)}</b>
        </div>
      ))}
      <div className="order-line"><span>Subtotal</span><span>{money(b.subtotal)}</span></div>
      <div className="order-line"><span>Discount</span><span>{money(b.discount ?? 0)}</span></div>
      <div className="order-line"><span>Tax</span><span>{money(b.tax ?? 0)}</span></div>
      <div className="order-line"><span>Service charge</span><span>{money(b.serviceCharge ?? 0)}</span></div>
      <div className="order-line total">
        <span>Total</span>
        <span>{money(b.totalAmount)}</span>
      </div>
      {ticket.data && (
        <img
          src={ticket.data.qr}
          loading="eager"
          width={160}
          height={160}
          className="ticket-qr"
          alt="Secure ticket verification QR code"
        />
      )}
      {b.bookingStatus === "confirmed" && (
        <>
          <p>
            Arrive 15 minutes before your session. Follow all instructor
            directions.
          </p>
          <div className="ticket-actions">
            <Button onClick={download}>
              <Download size={16} /> Download PDF ticket
            </Button>
            <Button asChild variant="outline">
              <Link href="/my-bookings">My bookings</Link>
            </Button>
            <Button
              variant="outline"
              disabled={bookingAvailability.disabled}
              onClick={() => {
                resetBooking();
                showBooking();
              }}
            >
              Book another experience <ArrowRight size={16} />
            </Button>
          </div>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
