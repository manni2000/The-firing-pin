"use client";
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, MapPin, Phone, Mail, Crosshair } from 'lucide-react';
import { venueContact as fallbackContact } from '@/lib/venue-contact';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function AboutPage() {
  const { data } = useQuery({ queryKey: ['venue'], queryFn: () => api<Array<{ contactPerson?: string; contact?: string; email?: string; address?: string }>>('/venues') });
  const venue = data?.[0];
  const venueContact = { person: venue?.contactPerson || fallbackContact.person, phone: venue?.contact || fallbackContact.phone, email: venue?.email || fallbackContact.email, address: venue?.address || fallbackContact.address };
  return <div className="about-editorial">
    <header className="container about-editorial-intro">
      <span className="eyebrow">THE FIRING PIN / OUR STORY</span>
      <h1>A different kind of<br /><span>time well spent.</span></h1>
      <div className="about-editorial-intro-bottom"><p>A place to slow down, try something new, and enjoy the focus of recreational target shooting. Find us at Savin Kingdom, Siliguri.</p><a href="#our-approach" className="about-editorial-anchor">Get to know us <span aria-hidden="true">↓</span></a></div>
    </header>
    <figure className="container about-editorial-panorama about-equipment-banner">
      <Image src="/images/equipment/co2-pistol-rifle-combo.webp" alt="Illustrative CO₂ sporting air pistol and air rifle on a dark studio bench with red accent lighting" fill loading="eager" fetchPriority="high" sizes="(max-width: 650px) 100vw, (max-width: 1300px) 60vw, 750px" />
      <div className="about-panorama-shade" />
      <figcaption><span><MapPin size={15} /> SILIGURI, WEST BENGAL</span><strong>A little focus.<br />A moment of your own.</strong></figcaption><small>ILLUSTRATIVE EQUIPMENT VISUAL</small>
    </figure>
    <section className="container about-editorial-story" id="our-approach">
      <div className="about-chapter"><span>01 / THE IDEA</span><h2>More than<br />another day out.</h2></div>
      <div className="about-editorial-prose"><p className="about-prose-lead">The Firing Pin brings people together through a sport that rewards patience, attention, and a willingness to try.</p><p>You might arrive curious about your first shot, looking for a different plan with friends, or ready to work on your aim. Our approach is the same: a clear introduction, instructor guidance, and time to enjoy the experience.</p><p>Our sessions bring together gel blasters, PCP air rifles, and CO₂ equipment. You choose the experience that interests you; we help you get started.</p><Link href="/gallery" className="about-editorial-link">Explore the gallery <ArrowUpRight size={16} /></Link></div>
    </section>
    <section className="about-editorial-values"><div className="container about-values-layout">
      <div className="about-chapter"><span>02 / OUR APPROACH</span><h2>Good guidance.<br />A warm welcome.</h2><p>The details that shape your time with us.</p></div>
      <div className="about-values-list">{[
        ['01', 'A welcome for first-timers', 'You don’t need previous shooting experience. Ask questions, find your stance, and learn at your own pace with an instructor by your side.'],
        ['02', 'Preparation before participation', 'Every session starts with a briefing. Chest guards, knee guards, and protective eyewear are provided, with guidance on fitting and use. Follow all range commands throughout your visit.'],
        ['03', 'Time worth sharing', 'Visit on your own or bring a group for a friendly challenge. Our one-hour sessions give your plans a clear starting point and a fresh experience to share.'],
      ].map(([number, title, text]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div>
    </div></section>
    <section className="container about-editorial-visit">
      <div className="about-chapter"><span>03 / YOUR VISIT</span><h2>Arrive curious.<br />Leave with a story.</h2></div>
      <div className="about-visit-notes"><p>Arrive 15 minutes before the session on your ticket. Wear comfortable clothing and closed-toe shoes, and keep your booking confirmation ready.</p><p>An adult can book Gel Blaster online for players under 12. Online bookings that include Airsoft or other activities require all players to be 12 or older.</p><Link href="/faq" className="about-editorial-link">Read the visitor FAQs <ArrowUpRight size={16} /></Link></div>
    </section>
    <section className="container about-editorial-contact" aria-labelledby="about-contact-heading">
      <div className="about-contact-intro"><Crosshair size={30} /><span className="eyebrow">A REAL PERSON TO HELP YOU PLAN</span><h2 id="about-contact-heading">Let’s make your visit happen.</h2><p>Speak with {venueContact.person} for bookings and visitor enquiries.</p><div className="about-contact-links"><a href={`tel:${venueContact.phone}`}><Phone size={15} />{venueContact.phone}</a><a href={`mailto:${venueContact.email}`}><Mail size={15} />{venueContact.email}</a></div></div>
      <div className="about-contact-location"><span className="eyebrow">FIND THE FIRING PIN</span><address><MapPin size={20} /><span>{venueContact.address}</span></address><Link href="/contact" className="btn btn-primary">Contact & directions <ArrowUpRight size={17} /></Link></div>
    </section>
  </div>;
}
