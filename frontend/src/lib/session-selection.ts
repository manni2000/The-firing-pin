export type SessionSlot = {
  _id: string;
  date?: string;
  start: string;
  end: string;
  remaining: number;
};
export function resolveSession(
  saved: SessionSlot | null,
  live: SessionSlot[] | undefined,
) {
  if (!saved || !live) return undefined;
  const sameInstant = (a: string, b: string) =>
    Number.isFinite(Date.parse(a)) && Date.parse(a) === Date.parse(b);
  return (
    live.find((s) => s._id === saved._id) ||
    live.find(
      (s) =>
        sameInstant(s.start, saved.start) &&
        sameInstant(s.end, saved.end) &&
        (!saved.date || !s.date || s.date === saved.date),
    )
  );
}
