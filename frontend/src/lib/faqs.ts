import { venueContact } from './venue-contact';

type Faq = { _id: string; title: string; body: string };

export const defaultFaqs: Faq[] = [
  {
    _id: 'first-visit', title: 'Do I need prior shooting experience?',
    body: 'No prior experience is required. Our experiences include instructor guidance and a safety briefing. Follow your instructor’s directions throughout your visit.',
  },
  {
    _id: 'age-requirements', title: 'What are the age requirements?',
    body: 'An adult can book Gel Blaster online for players under 12. Bookings that include Airsoft or other activities require all players to be 12 or older. For other options for players under 12, visit our office at Seven Kingdom.',
  },
  {
    _id: 'arrival', title: 'When should I arrive, and what should I wear?',
    body: 'Arrive at least 15 minutes before your booked session with your digital ticket ready. Wear comfortable clothing and closed-toe shoes, and follow the safety and equipment instructions given at the venue.',
  },
  {
    _id: 'group-booking', title: 'Can I book for a group?',
    body: 'Yes. Choose your participant count and an available session, then select your activities. Availability depends on session and equipment capacity. Contact us about larger groups before making a booking.',
  },
  {
    _id: 'duration', title: 'How long is an experience?',
    body: 'Activity duration is shown with each experience. The booking calendar shows the start and end of the available session in Indian Standard Time (IST). Review both before confirming your selection.',
  },
  {
    _id: 'booking-payment', title: 'How do I book, and when is my booking confirmed?',
    body: 'Create an account or sign in, select an available session and your activities, and review your details at checkout. Book online and complete your payment securely at checkout. A selected session or temporary hold is not a confirmed booking; check the verified payment and booking status in My Bookings.',
  },
  {
    _id: 'tickets', title: 'Where can I find my ticket?',
    body: 'Sign in to the account used to book and open My Bookings. Select a confirmed booking to view its details and download the ticket. Keep the ticket ready when you arrive.',
  },
  {
    _id: 'payment-help', title: 'What if my payment is debited but my booking is not confirmed?',
    body: `Check My Bookings before attempting another payment. If the status is unclear, contact ${venueContact.email} or ${venueContact.phone} with your booking number and payment reference so the team can check it.`,
  },
  {
    _id: 'cancellations', title: 'Where can I check cancellation and refund information?',
    body: 'Read the Refund Policy and Terms & Conditions linked in the footer before paying. Contact support with your booking reference for help with cancellation, rescheduling, or payment issues.',
  },
  {
    _id: 'location', title: 'Where is The Firing Pin?',
    body: `${venueContact.address}. Visit our Contact page for directions, or call ${venueContact.phone} before your visit.`,
  },
];

// Published admin FAQs take precedence; empty or unavailable content still has useful answers.
export function faqsFor(content?: Array<Faq & { kind: string }>): Faq[] {
  const published = content?.filter(item => item.kind === 'faq');
  return published?.length ? published : defaultFaqs;
}
