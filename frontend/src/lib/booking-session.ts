// Transient checkout context only. Booking records are saved and fetched through the API.
// This clears on reload; signed-in customers can recover bookings from My Bookings.
const values = new Map<string, string>();
export const bookingSession = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => { values.set(key, value); },
  removeItem: (key: string) => { values.delete(key); },
};
