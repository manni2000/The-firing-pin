"use client";
import Link from "next/link";
import { policies, POLICY_VERSION } from "@/lib/policies";
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const policyLinks = [
  ["privacy-policy", "Privacy Policy"], ["terms-and-conditions", "Terms & Conditions"],
  ["refund-policy", "Refund Policy"],
];
export function LegalCenter({ path }: { path: string }) {
  const { data } = useQuery({ queryKey: ['content'], queryFn: () => api<Array<{ slug: string; title: string; body: string; kind: string; version?: number; effectiveDate?: string }>>('/content') });
  const published = data?.find(item => item.kind === 'legal' && item.slug === path.slice(1));
  const policy = published ?? policies.find(item => item.slug === path.slice(1));
  const sections = policy?.body.split(/\n\n+/) ?? [];
  const headings = sections.filter(item => item.startsWith("## "));
  return <section className="container legal-center">
    <span className="eyebrow">THE FIRING PIN / POLICIES & SUPPORT</span>
    <h1>{policy?.title ?? policyLinks.find(([slug]) => path === `/${slug}`)?.[1] ?? "Our policies"}</h1>
    <p className="legal-contact">Questions about your booking or privacy? <a href="mailto:thefiringpin2026@gmail.com">thefiringpin2026@gmail.com</a></p>
    <div className="legal-layout">
      <nav aria-label="Legal policies">{policyLinks.map(([slug, title]) => <Link key={slug} href={`/${slug}`} aria-current={path === `/${slug}` ? "page" : undefined}>{title}</Link>)}</nav>
      <div>
        {path === "/legal" ? <div className="legal-cards">{policyLinks.map(([slug, title]) => <Link key={slug} href={`/${slug}`}><h2>{title}</h2><span>Read policy →</span></Link>)}</div> : policy ? <article className="legal-copy">
          <p className="eyebrow">{published ? (published.effectiveDate ? `Effective from ${new Date(published.effectiveDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' })} · ` : '') : 'Effective from 1 November 2026 · '}Version {published?.version ?? POLICY_VERSION}</p>
          <details className="legal-contents"><summary>On this page</summary>{headings.map((heading, index) => <a key={index} href={`#section-${index}`}>{heading.slice(3)}</a>)}</details>
          {sections.map((block, index) => block.startsWith("## ") ? <h2 id={`section-${headings.indexOf(block)}`} key={index}>{block.slice(3)}</h2> : block.startsWith("- ") ? <ul key={index}>{block.split("\n").map((line, n) => <li key={n}>{line.replace(/^- /, "")}</li>)}</ul> : <p key={index}>{block}</p>)}
          <p>Need help? <a href="mailto:thefiringpin2026@gmail.com">Email support</a> with your booking reference.</p>
        </article> : <p>This policy is unavailable. Please contact support before paying.</p>}
      </div>
    </div>
  </section>;
}
