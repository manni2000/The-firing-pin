import { Booking } from '../models.js';

export async function withCustomerSummaries(customers: any[]) {
  const bookings = await Booking.find({ userId: { $in: customers.map(customer => customer._id) } })
    .select('userId bookingNumber date slotId participantCount activities subtotal discount tax serviceCharge totalAmount bookingStatus paymentStatus createdAt')
    .populate('slotId', 'startTime endTime')
    .sort({ createdAt: -1 }).lean();
  const grouped = new Map<string, typeof bookings>();
  for (const booking of bookings) {
    const key = String(booking.userId);
    const history = grouped.get(key) ?? [];
    history.push(booking);
    grouped.set(key, history);
  }
  return customers.map(customer => {
    const history = grouped.get(String(customer._id)) ?? [];
    const latest = history[0];
    return {
      ...customer,
      bookingCount: history.length,
      participantCount: latest?.participantCount ?? 0,
      activities: latest?.activities ?? [],
      totalAmount: latest?.totalAmount ?? 0,
      bookingStatus: latest?.bookingStatus ?? 'no_booking',
      paymentStatus: latest?.paymentStatus ?? 'not_applicable',
      bookings: history,
    };
  });
}
