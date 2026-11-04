"use client";
import { useState } from "react";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ScheduleFields({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const data = JSON.parse(value);
  const [date, setDate] = useState("");
  const change = (key: string, value: unknown) => onChange(JSON.stringify({ ...data, [key]: value }, null, 2));
  return <div className="schedule-fields">
    <label className="schedule-status">
      <input type="checkbox" checked={data.bookingEnabled} onChange={event => change("bookingEnabled", event.target.checked)} />
      <span><strong>Bookings {data.bookingEnabled ? "open" : "closed"}</strong><small>Allow new bookings and checkout. Confirmed bookings stay valid.</small></span>
    </label>
    <label className="schedule-status">
      <input type="checkbox" checked={data.bookingComingSoon === true} onChange={event => change("bookingComingSoon", event.target.checked)} />
      <span><strong>Booking Coming Soon</strong><small>Show ?Booking Coming Soon? on website booking buttons and pause new bookings. Turn off to restore the booking status above.</small></span>
    </label>
    <fieldset className="schedule-days">
      <legend>Booking open days <small>(IST)</small></legend>
      <p>Select the days customers can book. Leave all unchecked to close every day.</p>
      <div>{[1, 2, 3, 4, 5, 6, 0].map(index => <label key={index}>
        <input type="checkbox" checked={!data.closedWeekdays.includes(index)} onChange={event => change("closedWeekdays", event.target.checked ? data.closedWeekdays.filter((day: number) => day !== index) : [...data.closedWeekdays, index].sort())} />
        {weekdays[index]}
      </label>)}</div>
    </fieldset>
    <div className="schedule-limits">
      <label>Participants per session
        <input type="number" inputMode="numeric" min={1} max={100} required value={data.capacity} onChange={event => change("capacity", event.target.value === "" ? "" : Number(event.target.value))} />
        <small>Maximum people in a session.</small>
      </label>
      <label>Bookings per session
        <input type="number" inputMode="numeric" min={0} max={100} required value={data.bookingLimit} onChange={event => change("bookingLimit", event.target.value === "" ? "" : Number(event.target.value))} />
        <small>Use 0 for no booking limit.</small>
      </label>
    </div>
    <section className="schedule-blocked" aria-labelledby="blocked-dates-title">
      <h3 id="blocked-dates-title">Blocked dates</h3>
      <p>Close specific dates, including days normally open.</p>
      <div className="schedule-date-entry">
        <label>Choose a date<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
        <button type="button" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(date) || data.blockedDates.includes(date)} onClick={() => { change("blockedDates", [...data.blockedDates, date].sort()); setDate(""); }}>Add date</button>
      </div>
      {data.blockedDates.length ? <ul>{data.blockedDates.map((blocked: string) => <li key={blocked}>
        <time dateTime={blocked}>{new Date(blocked + "T12:00:00+05:30").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</time>
        <button type="button" aria-label={"Remove blocked date " + blocked} onClick={() => change("blockedDates", data.blockedDates.filter((item: string) => item !== blocked))}>Remove</button>
      </li>)}</ul> : <small>No dates blocked.</small>}
    </section>
  </div>;
}
