export const formDefaults: Record<string, Record<string, any>> = {
  bookings: { fullName: '', phone: '', instructions: '' },
  activities: { name: '', slug: '', description: '', basePrice: 200, weekendPrice: '', originalPrice: '', durationMinutes: 60, shotCount: '', minAge: 18, maxParticipants: 6, equipmentCapacity: 12, category: 'Precision', isActive: false, sortOrder: 0 },
  customers: { fullName: '', phone: '', isActive: true },
  content: { slug: '', title: '', body: '', kind: 'page' },
  legal: { slug: '', title: '', body: '', kind: 'legal', effectiveDate: '' },
  schedule: { bookingEnabled: true, bookingComingSoon: false, openHour: 13, closeHour: 21, duration: 60, buffer: 0, capacity: 12, bookingLimit: 0, horizon: 60, cutoffMinutes: 30, holdMinutes: 10, closedWeekdays: [], blockedDates: [], taxRate: 0, serviceCharge: 0 },
  settings: { name: 'The Firing Pin', slug: 'the-firing-pin', description: '', address: '', contactPerson: '', contact: '', email: '', mapUrl: '', facilities: [], timezone: 'Asia/Kolkata' },
};
export const resourceLabels: Record<string, string> = { bookings: 'booking contact', activities: 'experience', customers: 'customer', content: 'content', legal: 'policy', schedule: 'schedule', settings: 'venue' };
export const resourceHelp: Record<string, string> = {
  bookings: 'Search by booking number, guest name or mobile. Open a booking number to check in a guest, mark a session as played, or review attendance.',
  activities: 'Edit the title, price and description of the Pick Your Adrenaline cards on the homepage and Gallery. Saved changes appear on the website within a minute. Archive an experience to hide it and stop new bookings.',
  customers: 'Add customer profiles, update contact details and manage account access.',
  schedule: 'Open or close bookings, select booking open days, and set session capacity, booking limits and blocked dates (YYYY-MM-DD). Existing reservations are retained.',
  payments: 'Payment records are retained for reconciliation. View a record for its provider references and booking.',
  refunds: 'Open a request to review, approve, reject or reconcile it with the payment provider.',
  content: 'Manage website pages and FAQs using the content editor.',
  legal: 'Maintain policy text and effective dates. Policy revisions are recorded in the audit log.',
  settings: 'Manage your venue’s public contact details, address and facilities.',
  'audit-logs': 'A permanent record of staff actions. Audit entries cannot be edited or deleted.',
};
export function recordFields(resource: string, row: Record<string, any> = {}) {
  if (resource === 'bookings') row = { ...row, ...row.guestDetails };
  return Object.fromEntries(Object.entries(formDefaults[resource] ?? {}).map(([key, fallback]) => [
    key, key === 'effectiveDate' ? (row[key]?.slice(0, 10) ?? '') : (row[key] ?? fallback),
  ]));
}
