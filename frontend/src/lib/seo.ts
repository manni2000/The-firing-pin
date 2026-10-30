import type { Metadata } from 'next';
import { venueContact } from './venue-contact';

const configuredSiteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.thefiringpin.in');
if (configuredSiteUrl.hostname === 'thefiringpin.in') configuredSiteUrl.hostname = 'www.thefiringpin.in';
export const siteUrl = configuredSiteUrl.origin;
export const allowIndexing = process.env.SITE_NOINDEX !== 'true' && process.env.VERCEL_ENV !== 'preview';
export const publicPages = {
  '/': { title: 'The Firing Pin - Siliguri, India', description: 'Visit The Firing Pin at Savin Kingdom, Siliguri for instructor-guided gel blaster, PCP air rifle and CO₂ experiences. Explore activities and book a slot.' },
  '/experiences': { title: 'Shooting Experiences & Prices in Siliguri', description: 'Explore M4 VIPER BLACK GEL BLASTERs, PCP air rifles, CO₂ air pistols and combo experiences at The Firing Pin in Siliguri. View current prices and book your session.' },
  '/about': { title: 'About Our Shooting Experiences in Siliguri', description: 'Meet The Firing Pin in Siliguri: beginner-friendly target shooting, one-hour experiences and instructor guidance. Learn about our activities and safety equipment.' },
  '/venue': { title: 'Shooting Arena at Savin Kingdom, Siliguri', description: 'Find The Firing Pin at Savin Kingdom, Darjeeling More, Dagapur, Siliguri. View venue information and plan your instructor-supervised shooting experience.' },
  '/contact': { title: 'Contact & Directions in Siliguri', description: 'Contact The Firing Pin at Savin Kingdom, Siliguri. Call +91 99321 84979, email our team or get directions for bookings, group visits and venue enquiries.' },
  '/faq': { title: 'Shooting Experience FAQs', description: 'Planning your first visit to The Firing Pin in Siliguri? Find answers about experience levels, clothing, arrival times, group bookings and session changes.' },
  '/privacy-policy': { title: 'Privacy Policy', description: 'Read how The Firing Pin handles account information, booking details, payment references, essential cookies and privacy requests.' },
  '/terms-and-conditions': { title: 'Terms & Conditions', description: 'Review The Firing Pin booking terms, eligibility, digital tickets, safety requirements and customer support information before reserving an experience.' },
  '/refund-policy': { title: 'Cancellation & Refund Policy', description: 'Read The Firing Pin cancellation, rescheduling, payment reconciliation and refund information. Find contact details for booking and payment support.' },
} as const;
const privatePages: Record<string, string> = {
  '/login': 'Log In', '/register': 'Create Your Account', '/forgot-password': 'Reset Your Password', '/reset-password': 'Choose a New Password',
  '/booking': 'Book a Slot', '/checkout': 'Secure Checkout', '/my-bookings': 'My Bookings', '/booking/success': 'Booking Status', '/booking/failed': 'Payment Status',
};
export function isKnownPath(path: string) {
  return path in publicPages || path in privatePages || /^\/my-bookings\/[^/]+$/.test(path);
}
export function pageMetadata(path: string): Metadata {
  const page = publicPages[path as keyof typeof publicPages];
  if (!page) return { title: { absolute: 'The Firing Pin - Siliguri, India' }, robots: { index: false, follow: false }, openGraph: { title: 'The Firing Pin', description: 'Manage your account and bookings securely.' } };
  const title = path === '/' ? page.title : `${page.title} | The Firing Pin`;
  return {
    title: { absolute: title }, description: page.description,
    alternates: { canonical: new URL(path, siteUrl).toString() },
    robots: { index: allowIndexing, follow: true, googleBot: { index: allowIndexing, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
    openGraph: { type: 'website', locale: 'en_IN', siteName: 'The Firing Pin', title, description: page.description, url: new URL(path, siteUrl).toString(), images: [{ url: '/social-preview.png', width: 1200, height: 630, alt: 'The Firing Pin — Siliguri' }] },
    twitter: { card: 'summary_large_image', title, description: page.description, images: ['/social-preview.png'] },
  };
}
export function businessStructuredData() {
  return {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'SportsActivityLocation', '@id': `${siteUrl}/#business`, name: 'The Firing Pin', url: siteUrl, description: publicPages['/'].description,
        telephone: venueContact.phone, email: venueContact.email, logo: `${siteUrl}/images/the-firing-pin-emblem.png`,
        address: { '@type': 'PostalAddress', streetAddress: 'Savin Kingdom, Darjeeling More, behind Baba Loknath Temple, Dagapur', addressLocality: 'Siliguri', addressRegion: 'West Bengal', postalCode: '734003', addressCountry: 'IN' },
        contactPoint: { '@type': 'ContactPoint', telephone: venueContact.phone, email: venueContact.email, contactType: 'customer support' } },
      { '@type': 'WebSite', '@id': `${siteUrl}/#website`, name: 'The Firing Pin', url: siteUrl, inLanguage: 'en-IN', publisher: { '@id': `${siteUrl}/#business` } },
    ],
  };
}
export function breadcrumbStructuredData(path: string) {
  const page = publicPages[path as keyof typeof publicPages];
  if (!page || path === '/') return null;
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
    { '@type': 'ListItem', position: 2, name: page.title, item: new URL(path, siteUrl).toString() },
  ] };
}
