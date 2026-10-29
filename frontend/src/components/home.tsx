"use client";
import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  Crosshair,
  Users,
  CalendarDays,
  Clock,
  ChevronDown,
  Target,
} from "lucide-react";
import { api } from "@/lib/api";
import { useBooking } from "@/store/booking";
import { Button } from "./ui/button";
import { assetUrl, getPlacement } from "@/lib/media";
import { ActivityCards } from "./activity-cards";
import { EquipmentShowcase } from "./equipment-showcase";
import { ReviewForm } from "./review-form";
export function Home() {
  const show = useBooking((s) => s.show);
  const experience = getPlacement("experience");
  const { data: content } = useQuery({
    queryKey: ["content"],
    queryFn: () => api<any[]>("/content"),
  });
  const faqs = content?.filter((c) => c.kind === "faq").slice(0, 4);
  return (
    <>
      <section className="hero hero-floating">
        <div className="hero-float-atmosphere" aria-hidden="true" />
        <div className="hero-layout container">
          <div className="hero-copy">
            <span className="hero-kicker">
              <span /> INDOOR SHOOTING EXPERIENCES
            </span>
            <h1>
              Take Aim.
              <br />
              <span>Feel the Thrill.</span>
            </h1>
            <p>
              Enjoy target shooting with instructor guidance.
              <br />
              Choose your activity, book a slot, and take aim.
            </p>
            <div className="hero-actions">
              <Button onClick={show}>
                Book a Slot <ArrowUpRight size={18} />
              </Button>
              <Link className="explore-link" href="/experiences">
                View Experiences <ArrowRight size={17} />
              </Link>
            </div>
            <div className="hero-assurance">
              <ShieldCheck size={16} />
              <span>Instructor supervised</span>
              <span className="dot" />
              <span>No experience needed</span>
            </div>
          </div>
          <figure className="hero-floating-visual">
            <div className="hero-float-orbit" aria-hidden="true" />
            <div className="hero-floating-equipment">
              <Image src="/images/hero-floating-airsoft.webp" alt="Illustrative black recreational airsoft replica with an orange safety tip, floating in studio lighting" width={1774} height={887} loading="eager" fetchPriority="high" sizes="(max-width: 800px) 100vw, 58vw" />
            </div>
            <div className="hero-float-shadow" aria-hidden="true" />
          </figure>
          <div className="hero-bottom">
            <span>
              01 <i /> THE EXPERIENCE
            </span>
            <Link href="#experiences">
              SCROLL TO DISCOVER <ChevronDown size={14} />
            </Link>
          </div>
        </div>
      </section>
      <section className="trust-strip">
        <div className="container trust-grid">
          {[
            [
              ShieldCheck,
              "Safety comes first",
              "Instructor-supervised sessions",
            ],
            [Users, "First time? Perfect.", "Beginner-friendly experiences"],
            [
              Crosshair,
              "Find your kind of thrill",
              "Multiple shooting experiences",
            ],
            [
              CalendarDays,
              "Less waiting. More doing.",
              "Easy advance online booking",
            ],
          ].map(([Icon, title, desc]) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <div className="trust-item" key={String(title)}>
                <I size={25} />
                <div>
                  <h3>{String(title)}</h3>
                  <p>{String(desc)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <section className="section container" id="experiences">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <span className="short-line" /> PICK YOUR ADRENALINE
            </span>
            <h2>One arena. Endless ways to play.</h2>
            <p>Choose your challenge. We’ll take care of the rest.</p>
          </div>
          <Link className="text-link" href="/experiences">
            View all experiences <ArrowUpRight size={17} />
          </Link>
        </div>
        <ActivityCards />
        <div className="experience-note">
          <ShieldCheck size={15} />
          <span>
            Safety briefing, chest guard, knee guards & protective eyewear with every
            experience.
          </span>
          <Link href="/terms-and-conditions">
            Our safety commitment <ArrowRight size={13} />
          </Link>
        </div>
      </section>
      <section className="safety-feature container">
        <div className="safety-feature-photo">
          <Image
            src={assetUrl(experience.url)}
            loading="lazy"
            alt={experience.alt}
            fill
            sizes="(max-width: 800px) 100vw, 40vw"
          />
          {experience.illustrative && (
            <span className="photo-caption">ILLUSTRATIVE VISUAL</span>
          )}
        </div>
        <div>
          <span className="eyebrow">CONFIDENCE BEFORE THE FIRST SHOT</span>
          <h2>Good experiences start with good guidance.</h2>
          <p>
            Start with a clear briefing, a chest guard, knee guards, and
            protective eyewear. Your instructor helps you fit the equipment and
            guides you through the session. Take your time, ask questions, and
            enjoy the challenge.
          </p>
          <Link className="text-link" href="/terms-and-conditions">
            Explore our safety guidelines <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
      <section className="section container how-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">LESS PLANNING. MORE PLAYING.</span>
            <h2>From “let’s go” to your first shot.</h2>
          </div>
          <p>Your next great experience is just a few clicks away.</p>
        </div>
        <div className="steps">
          {[
            [
              CalendarDays,
              "Pick your moment",
              "Choose a date and a session that works for you.",
            ],
            [
              Crosshair,
              "Choose your experience",
              "Pick your activities and bring your people.",
            ],
            [
              ShieldCheck,
              "Book with confidence",
              "Review your booking and pay securely online.",
            ],
            [
              Clock,
              "Show up. Take your shot.",
              "Bring your ticket. We’ll handle the rest.",
            ],
          ].map(([Icon, title, desc], i) => {
            const I = Icon as typeof Target;
            return (
              <div className="step" key={String(title)}>
                <div className="step-top">
                  <I size={26} />
                  <span>0{i + 1}</span>
                </div>
                <h3>{String(title)}</h3>
                <p>{String(desc)}</p>
              </div>
            );
          })}
        </div>
      </section>
      <EquipmentShowcase />
      <section
        className="sample-reviews container"
        aria-labelledby="reviews-heading"
      >
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE EXPERIENCE, IN THEIR WORDS</span>
            <h2 id="reviews-heading">Great shots. Better stories.</h2>
            <p>Fictional sample reviews.</p>
          </div>
        </div>
        <div className="reviews-grid">
          {[
            {
              name: "Aarav Sharma",
              activity: "M4 VIPER BLACK GEL BLASTER",
              initials: "AS",
              rating: 5,
              quote:
                "My first time trying target shooting, and the guided session made it easy to get started. Such a fun way to break the weekend routine!",
            },
            {
              name: "Priya Deshmukh",
              activity: "Gel Blaster Pistol",
              initials: "PD",
              rating: 4.7,
              quote:
                "We came as a group and turned it into a friendly challenge. The gel blaster experience would definitely be my pick for another crew outing.",
            },
            {
              name: "Rohan Patel",
              activity: "Air Rifle",
              initials: "RP",
              rating: 4,
              quote:
                "Loved the focus and precision of the air rifle session. A refreshing change from the usual plans, with plenty of friendly competition.",
            },
          ].map((review) => (
            <article className="review-card" key={review.name}>
              <div
                className="review-stars"
                aria-label={`${review.rating} out of 5 stars, fictional sample rating`}
              >
                <span aria-hidden="true" style={{ background: `linear-gradient(90deg, var(--accent) ${review.rating / 5 * 100}%, #4b3a3d ${review.rating / 5 * 100}%)`, backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent" }}>★★★★★</span>
                <b>{review.rating.toFixed(1)}</b>
              </div>
              <blockquote>“{review.quote}”</blockquote>
              <div className="review-person">
                <span className="review-avatar" aria-hidden="true">
                  {review.initials}
                </span>
                <div>
                  <h3>{review.name}</h3>
                  <p>{review.activity}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
        <ReviewForm />
      </section>
      <section className="section container faq-section">
        <div>
          <span className="eyebrow">A LITTLE CLARITY BEFORE THE THRILL</span>
          <h2>
            Good questions.
            <br />
            Straight answers.
          </h2>
          <p>Everything you need to know before stepping up.</p>
          <Link className="text-link" href="/faq">
            Explore all FAQs <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="faq-list">
          {faqs?.map((f) => (
            <details key={f._id}>
              <summary>
                {f.title}
                <PlusIcon />
              </summary>
              <p>{f.body}</p>
            </details>
          ))}
          {!faqs?.length && (
            <>
              <details>
                <summary>
                  Do I need prior shooting experience?
                  <PlusIcon />
                </summary>
                <p>
                  No prior experience is required. Sessions start with a safety
                  briefing and guided instruction.
                </p>
              </details>
              <details>
                <summary>
                  What should I wear?
                  <PlusIcon />
                </summary>
                <p>
                  Wear comfortable clothing and closed-toe shoes. Follow the
                  venue’s published safety guidelines.
                </p>
              </details>
              <details>
                <summary>
                  Can I book for a group?
                  <PlusIcon />
                </summary>
                <p>
                  Yes. Select your participant count when choosing a session.
                  For larger groups, use our contact page.
                </p>
              </details>
            </>
          )}
        </div>
      </section>
      <section className="closing-cta">
        <div className="container">
          <Crosshair size={32} />
          <span className="eyebrow">YOUR NEXT GREAT STORY STARTS HERE</span>
          <h2>
            Find your focus.
            <br />
            Feel the thrill.
          </h2>
          <Button onClick={show}>
            Book Now <ArrowUpRight size={16} />
          </Button>
          <p>Step up. Take aim. Make it count.</p>
        </div>
      </section>
    </>
  );
}
function PlusIcon() {
  return <span className="plus-icon">+</span>;
}
