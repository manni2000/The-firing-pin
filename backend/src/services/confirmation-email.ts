export type ConfirmationDetails = {
  booking: {
    _id: unknown; bookingNumber: string; guestDetails: { fullName: string };
    date: string; participantCount: number;
    activities: Array<{ name: string; price: number; quantity: number }>;
    subtotal: number; discount?: number; tax: number; serviceCharge?: number;
    totalAmount: number; currency?: string;
  };
  slot: { start: Date | string; end: Date | string };
  payment: { provider?: string; providerPaymentId?: string; verifiedAt?: Date | string };
  venue: { name?: string; address?: string; contact?: string; email?: string };
  frontendUrl: string;
};
const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

export function confirmationEmail({ booking: b, slot, payment, venue, frontendUrl }: ConfirmationDetails) {
  const name = venue.name || 'The Firing Pin';
  const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: b.currency || 'INR' }).format(value);
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(new Date(`${b.date}T12:00:00+05:30`));
  const time = (value: Date | string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(value));
  const sessionTime = `${time(slot.start)} – ${time(slot.end)} IST`;
  const paidAt = payment.verifiedAt ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(payment.verifiedAt)) + ' IST' : '';
  const ticketUrl = new URL(`/my-bookings/${encodeURIComponent(String(b._id))}`, frontendUrl).href;
  const address = venue.address || 'Savin Kingdom, Darjeeling More, behind Baba Loknath Temple, Dagapur, Siliguri, West Bengal 734003';
  const contact = [venue.contact, venue.email].filter(Boolean).join(' · ');
  const summary: Array<[string, string]> = [
    ['Subtotal', money(b.subtotal)],
    ...(b.discount ? [['Discount', `−${money(b.discount)}`] as [string, string]] : []),
    ['Tax', money(b.tax)], ['Service charge', money(b.serviceCharge || 0)],
  ];
  const row = (label: string, value: string) => `<tr><td style="padding:9px 0;color:#666;vertical-align:top">${escape(label)}</td><td style="padding:9px 0;text-align:right;font-weight:600;overflow-wrap:anywhere">${escape(value)}</td></tr>`;
  const items = b.activities.map(a => `<tr><td style="padding:12px 0;border-bottom:1px solid #eee">${escape(a.name)}<br><span style="font-size:12px;color:#666">${escape(money(a.price))} × ${a.quantity}</span></td><td style="padding:12px 0;text-align:right;border-bottom:1px solid #eee">${escape(money(a.price * a.quantity))}</td></tr>`).join('');
  const subject = `Payment received · Booking ${b.bookingNumber} confirmed`;
  const text = `${name}\nPAYMENT RECEIVED · BOOKING CONFIRMED\n\nHi ${b.guestDetails.fullName},\nYour payment was successful and your session is reserved.\n\nBooking: ${b.bookingNumber}\nDate: ${date}\nTime: ${sessionTime}\nParticipants: ${b.participantCount}\n\nYOUR EXPERIENCES\n${b.activities.map(a => `${a.name} — ${a.quantity} × ${money(a.price)} = ${money(a.price * a.quantity)}`).join('\n')}\n\n${summary.map(([k, v]) => `${k}: ${v}`).join('\n')}\nTotal paid: ${money(b.totalAmount)}\nPayment reference: ${payment.providerPaymentId || 'See My Bookings'}${payment.provider ? `\nPayment provider: ${payment.provider}` : ''}${paidAt ? `\nPaid on: ${paidAt}` : ''}\n\nVIEW BOOKING & DOWNLOAD TICKET\n${ticketUrl}\nSign in with the account used for this booking.\n\nYOUR VISIT\n${name}\n${address}\nArrive 15 minutes before your session. Keep your digital ticket ready and follow your instructor's safety directions.${contact ? `\nQuestions? ${contact}` : ''}\n\nThank you for choosing ${name}.`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Booking confirmed</title></head>
<body style="margin:0;background:#f2f3f5;font-family:Arial,Helvetica,sans-serif;color:#202024">
<div style="display:none;max-height:0;overflow:hidden">Your session is confirmed. ${escape(date)} · ${escape(sessionTime)} · ${escape(b.bookingNumber)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden">
<tr><td style="padding:28px;background:#111115;border-bottom:4px solid #ed1538;color:#fff"><div style="font-size:23px;font-weight:800;letter-spacing:2px">${escape(name.toUpperCase())}</div><div style="margin-top:8px;font-size:10px;letter-spacing:2px;color:#ff6c83">PRECISION. PASSION. PLAY.</div></td></tr>
<tr><td style="padding:28px"><span style="font-size:11px;font-weight:bold;letter-spacing:1px;color:#18734b">PAYMENT RECEIVED · BOOKING CONFIRMED</span>
<h1 style="font-size:28px;line-height:1.25;margin:16px 0">Your next great experience is booked.</h1>
<p style="font-size:15px;line-height:1.7">Hi ${escape(b.guestDetails.fullName)},<br>Your payment was successful. We look forward to welcoming you to ${escape(name)}.</p>
<h2 style="font-size:17px;margin-top:28px">Your session</h2>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${row('Booking reference', b.bookingNumber)}${row('Date', date)}${row('Time', sessionTime)}${row('Participants', String(b.participantCount))}</table>
<h2 style="font-size:17px;margin-top:28px">Your experiences</h2>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px"><tr><th scope="col" style="text-align:left;padding:10px 0;color:#666">Experience / quantity</th><th scope="col" style="text-align:right;color:#666">Amount</th></tr>${items}</table>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-top:14px">${summary.map(([k, v]) => row(k, v)).join('')}<tr><td style="padding:18px 0;border-top:2px solid #222;font-weight:bold;font-size:18px">Total paid</td><td style="padding:18px 0;border-top:2px solid #222;text-align:right;font-weight:bold;font-size:20px">${escape(money(b.totalAmount))}</td></tr>${row('Payment reference', payment.providerPaymentId || 'See My Bookings')}${payment.provider ? row('Payment provider', payment.provider) : ''}${paidAt ? row('Paid on', paidAt) : ''}</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td style="background:#da1233;border-radius:6px"><a href="${escape(ticketUrl)}" style="display:inline-block;padding:16px 22px;color:#fff;text-decoration:none;font-size:14px;font-weight:bold">View booking &amp; download ticket →</a></td></tr></table>
<p style="font-size:12px;color:#666;line-height:1.6">Sign in with the account used for this booking. You can also find your ticket under My Bookings.</p>
<div style="background:#f6f6f8;padding:20px;margin-top:28px;border-radius:8px"><h2 style="font-size:17px;margin:0 0 12px">Ready for your visit?</h2><p style="font-size:14px;line-height:1.7;margin:0"><strong>${escape(name)}</strong><br>${escape(address)}<br><br>Arrive <strong>15 minutes early</strong>. Keep your digital ticket ready and follow your instructor’s safety directions.</p></div>
${contact ? `<p style="font-size:13px;line-height:1.7">Need a hand? ${escape(contact)}</p>` : ''}
<p style="font-size:13px;color:#666;line-height:1.7;margin-top:24px">Thank you for choosing ${escape(name)}.<br>A little focus. A lot of adrenaline.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}
