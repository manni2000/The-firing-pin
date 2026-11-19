const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function attendanceLabel(status: unknown): string {
  if (status === "checked_in") return "Checked In";
  if (status === "played") return "Played";
  return "Pending";
}

// Format display values only; API payloads and date inputs keep their original values.
export function displayDate(value: unknown): unknown {
  if (typeof value !== 'string' || (!dateOnly.test(value) && !timestamp.test(value))) return value;
  const onlyDate = dateOnly.test(value);
  const parsed = new Date(onlyDate ? `${value}T00:00:00+05:30` : value);
  if (Number.isNaN(parsed.getTime())) return value;
  const day = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
  }).format(parsed);
  if (onlyDate) return day;
  const time = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(parsed).toUpperCase();
  return `${day}, ${time} IST`;
}

export function displayValue(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'object') return JSON.stringify(value, (key, item) =>
    ['email', 'password', 'passwordHash', 'refreshHash', 'resetHash'].includes(key) ? undefined : displayDate(item), 2);
  return String(displayDate(value));
}
