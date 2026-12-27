"use client";
import { ScheduleFields } from "./schedule-fields";
import { formDefaults } from '@/lib/resource-forms';
const label = (key: string) =>
  key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
export function Fields({
  value,
  onChange,
  resource,
}: {
  value: string;
  onChange: (s: string) => void;
  resource?: string;
}) {
  if (resource === "schedule") return <ScheduleFields value={value} onChange={onChange} />;
  const data = JSON.parse(value);
  const isNumeric = (key: string) =>
    typeof formDefaults[resource ?? '']?.[key] === 'number' || ['weekendPrice', 'originalPrice', 'shotCount'].includes(key);
  const fieldLabel = (key: string) => resource === 'activities'
    ? ({ name: 'Title', basePrice: 'Price (INR per person)', weekendPrice: 'Weekend price (INR, optional)', originalPrice: 'Original price shown crossed out (INR, optional)' }[key] ?? label(key))
    : label(key);
  const change = (key: string, v: unknown) =>
    onChange(JSON.stringify({ ...data, [key]: v }, null, 2));
  return (
    <div className="edit-fields">
      {Object.entries(data).map(([key, v]) =>
        key === 'closedWeekdays' ? (
          <fieldset className="weekday-field" key={key}><legend>Booking open days (IST)</legend><p>Select the days customers can book. Unchecked days are closed. No days selected means all days are closed.</p><div>{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => <label className="toggle-field" key={day}><input type="checkbox" checked={!(v as number[]).includes(index)} onChange={e => change(key, e.target.checked ? (v as number[]).filter(value => value !== index) : [...v as number[], index].sort())} />{day}</label>)}</div></fieldset>
        ) : key === 'kind' || key === 'timezone' ? (
          <label key={key}>{label(key)}
            <select value={String(v)} onChange={e => change(key, e.target.value)} disabled={resource === 'legal' || key === 'timezone'}>
              {(key === 'timezone' ? ['Asia/Kolkata'] : resource === 'legal' ? ['legal'] : ['page', 'faq']).map(option => <option key={option} value={option}>{option === 'faq' ? 'FAQ' : option}</option>)}
            </select>
          </label>
        ) : typeof v === "boolean" ? (
          <label key={key} className="toggle-field">
            <input
              type="checkbox"
              checked={v}
              onChange={(e) => change(key, e.target.checked)}
            />
            {key === "bookingEnabled" ? (v ? "Bookings open" : "Bookings closed") : label(key)}
            {key === "bookingEnabled" && <small>Turn off to pause new bookings and checkout on the website. Existing confirmed bookings remain valid.</small>}
          </label>
        ) : Array.isArray(v) ? (
          <label key={key}>
            {label(key)}{" "}
            <small>
              (
              {["closedWeekdays"].includes(key)
                ? "weekday numbers 0–6, comma separated"
                : "one entry per line"}
              )
            </small>
            <textarea
              value={v.join(key === "closedWeekdays" ? ", " : "\n")}
              onChange={(e) =>
                change(
                  key,
                  e.target.value
                    .split(key === "closedWeekdays" ? "," : "\n")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((s) => (key === "closedWeekdays" ? Number(s) : s)),
                )
              }
            />
          </label>
        ) : typeof v === "string" &&
          (["body", "description", "instructions"].includes(key) || v.length > 150) ? (
          <label key={key}>
            {label(key)}
            <textarea required={key === 'body'} maxLength={key === 'body' ? 30000 : key === 'description' ? 1000 : undefined} value={v} onChange={(e) => change(key, e.target.value)} />
          </label>
        ) : (
          <label key={key}>
            {fieldLabel(key)}
            <input
              type={isNumeric(key) ? 'number' : key === 'email' ? 'email' : key === 'effectiveDate' ? 'date' : key === 'mapUrl' ? 'url' : key === 'phone' || key === 'contact' ? 'tel' : 'text'}
              required={['name', 'slug', 'fullName', 'title', 'body', 'basePrice', 'email', 'phone'].includes(key) && !(resource === 'settings' && key === 'email')}
              min={isNumeric(key) ? (['basePrice', 'weekendPrice', 'originalPrice', 'shotCount', 'durationMinutes', 'capacity', 'equipmentCapacity', 'maxParticipants', 'horizon', 'holdMinutes'].includes(key) ? 1 : 0) : undefined}
              step={key === "taxRate" ? "0.01" : 1}
              value={String(v ?? "")}
              onChange={(e) =>
                change(
                  key,
                  isNumeric(key)
                    ? (e.target.value === '' ? '' : Number(e.target.value))
                    : e.target.value,
                )
              }
            />
          </label>
        ),
      )}
    </div>
  );
}
