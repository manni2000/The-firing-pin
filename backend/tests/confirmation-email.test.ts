import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmationEmail, type ConfirmationDetails } from '../src/services/confirmation-email.js';

const details: ConfirmationDetails = {
  booking: {
    _id: 'booking-123', bookingNumber: 'TFP-123', guestDetails: { fullName: '<script>Visitor</script>' },
    date: '2026-11-05', participantCount: 2,
    activities: [{ name: 'SIG SAUER M17', price: 300, quantity: 2 }],
    subtotal: 700, discount: 50, tax: 35, serviceCharge: 15, totalAmount: 700,
  },
  slot: { start: '2026-11-05T08:30:00Z', end: '2026-11-05T09:30:00Z' },
  payment: { provider: 'razorpay', providerPaymentId: 'pay_123', verifiedAt: '2026-11-04T10:00:00Z' },
  venue: { name: 'The Firing Pin', address: 'Test venue address', contact: '+919932184979' },
  frontendUrl: 'https://example.com',
};

test('confirmation includes session, selected experiences, amounts, reference and account ticket link', () => {
  const email = confirmationEmail(details);
  for (const value of ['TFP-123', 'SIG SAUER M17', 'pay_123', 'Test venue address', 'Participants', 'Discount', 'Service charge', 'Total paid', 'IST', '15 minutes']) {
    assert.ok(email.html.includes(value), value);
    assert.ok(email.text.includes(value), value);
  }
  assert.match(email.text, /2:00 pm.*3:00 pm/i);
  assert.match(email.text, /2 × ₹300\.00 = ₹700\.00/);
  assert.ok(email.html.includes('https://example.com/my-bookings/booking-123'));
  assert.ok(email.html.includes('&lt;script&gt;Visitor&lt;/script&gt;'));
  assert.ok(!email.html.includes('<script>'));
});

test('optional venue/payment details use readable fallbacks', () => {
  const email = confirmationEmail({ ...details, venue: {}, payment: {} });
  assert.ok(email.html.includes('The Firing Pin'));
  assert.ok(email.text.includes('See My Bookings'));
  assert.ok(!email.html.includes('undefined'));
  assert.ok(!email.text.includes('undefined'));
});
