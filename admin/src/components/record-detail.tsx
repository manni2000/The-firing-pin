"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X, RotateCcw, Mail, Download } from "lucide-react";
import { request, API, money } from "@/lib/api";
import { useModalFocus } from '@/lib/use-modal-focus';
import { attendanceLabel, displayValue } from '@/lib/date-format';
export function RecordDetail({
  resource,
  record: initialRecord,
  role,
  onClose,
}: {
  resource: string;
  record: any;
  role: string;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState('');
  const [completed, setCompleted] = useState(false);
  const [attendanceUpdate, setAttendanceUpdate] = useState<Record<string, unknown>>({});
  const record = initialRecord.checkInStatus === "played" ? initialRecord : { ...initialRecord, ...attendanceUpdate };
  const refundAmount = String(record.totalAmount ?? '');
  const canManageAttendance = ["superadmin", "manager", "staff"].includes(role);
  const attendance = record.checkInStatus ?? "pending";
  const venueDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const canCheckIn = attendance === "pending" && record.bookingStatus === "confirmed" && record.paymentStatus === "paid" && record.date === venueDate;
  const canMarkPlayed = attendance === "checked_in" && record.bookingStatus === "confirmed";
  const pendingMessage = ["cancelled", "expired"].includes(record.bookingStatus) ? "This booking is closed. No check-in was recorded."
    : record.bookingStatus !== "confirmed" ? "Check-in opens once this booking is confirmed."
    : record.paymentStatus !== "paid" ? "Check-in requires a paid booking."
    : record.date < venueDate ? "The session date has passed. No check-in was recorded."
    : record.date !== venueDate ? "Check-in opens on the scheduled day."
    : "Verify the guest’s name or mobile number before checking them in.";
  useModalFocus(true, () => { if (!busy) onClose(); });
  const client = useQueryClient();
  async function action(name: string, body: any = {}) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await request(`/admin/${resource}/${record._id}/${name}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      client.invalidateQueries();
      if (name === "check-in" || name === "mark-played") {
        const { checkInStatus, checkedInAt, checkedInByName, playedAt, playedByName } = result.data;
        setAttendanceUpdate(previous => ({
          ...previous, checkInStatus, checkedInAt,
          ...(checkedInByName ? { checkedInByName } : {}),
          ...(playedAt ? { playedAt, playedByName } : {}),
        }));
        setMessage(name === "check-in" ? "Guest checked in." : "Session recorded as played.");
        return;
      }
      setCompleted(true);
      setMessage(
        "Action completed. Close this window to see the updated record.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    try {
      const r = await fetch(`${API}/tickets/${record._id}/download`, {
        credentials: "include",
        headers: { "X-Session-Scope": "admin" },
      });
      if (!r.ok) throw new Error("Ticket is not available for this booking");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = record.bookingNumber + ".pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="modal-backdrop">
      <section
        className="editor"
        role="dialog"
        aria-modal="true"
        aria-label="Record details"
      >
        <div className="panel-title">
          <h2>
            {record.bookingNumber ??
              record.name ??
              record.title ??
              "Record details"}
          </h2>
          <button disabled={busy} onClick={onClose} aria-label="Close details">
            <X size={16} />
          </button>
        </div>
        {resource === "bookings" && (
          <>
            <dl className="booking-record-summary">
              <div><dt>Guest</dt><dd>{record.guestDetails?.fullName || "Guest name unavailable"}</dd></div>
              <div><dt>Mobile</dt><dd>{record.guestDetails?.phone || "Mobile number unavailable"}</dd></div>
              <div><dt>Session</dt><dd>{displayValue(record.slotId?.start ?? record.date)}</dd></div>
              <div><dt>Booking</dt><dd>{displayValue(record.bookingStatus).replaceAll("_", " ")}</dd></div>
              <div><dt>Payment</dt><dd>{displayValue(record.paymentStatus).replaceAll("_", " ")} · {money(record.totalAmount ?? 0)}</dd></div>
              <div><dt>Players</dt><dd>{record.participantCount}</dd></div>
              {!!record.activities?.length && <div><dt>Activities</dt><dd>{record.activities.map((item: {name: string; quantity: number}) => `${item.name} × ${item.quantity}`).join(", ")}</dd></div>}
              {record.instructions && <div><dt>Booking notes</dt><dd>{record.instructions}</dd></div>}
            </dl>
            <section className="booking-attendance" aria-label="Attendance">
              <div className="panel-title"><h3>Attendance</h3><span className="badge" data-attendance={attendance}>{attendanceLabel(attendance)}</span></div>
              {attendance === "pending" ? <p>{pendingMessage}</p> : (
                <ol className="attendance-history">
                  <li><strong>Checked in</strong><span>{record.checkedInAt ? displayValue(record.checkedInAt) : "Time unavailable"}{record.checkedInByName && ` · ${record.checkedInByName}`}</span></li>
                  {attendance === "played" && <li><strong>Played</strong><span>{record.playedAt ? displayValue(record.playedAt) : "Time unavailable"}{record.playedByName && ` · ${record.playedByName}`}</span></li>}
                </ol>
              )}
              {canManageAttendance && !completed && canCheckIn && (
                <button className="gold" disabled={busy} onClick={() => action("check-in")}>Check in guest</button>
              )}
              {canManageAttendance && !completed && canMarkPlayed && (
                <>
                  <p>Mark as played once the guest finishes the session.</p>
                  <button className="gold" disabled={busy} onClick={() => action("mark-played")}>Mark as played</button>
                </>
              )}
            </section>
          </>
        )}
        {resource === 'customers' && (
          <section className="customer-booking-history" aria-label="Customer booking summary">
            <h3>Booking history</h3>
            <p>Guns, quantities and final amounts saved with each reservation.</p>
            {!record.bookings?.length && <p>No bookings yet. This customer has signed up but has no saved reservation.</p>}
            {record.bookings?.map((booking: any) => (
              <article className="customer-booking-card" key={booking._id}>
                <div className="panel-title"><strong>{booking.bookingNumber}</strong><span className="badge">{booking.bookingStatus.replaceAll('_', ' ')}</span></div>
                <p>{displayValue(booking.date)} · {booking.participantCount} participants · Payment: {booking.paymentStatus.replaceAll('_', ' ')}</p>
                <ul>{booking.activities.map((item: any, index: number) => <li key={index}>{item.name} × {item.quantity} <span>{money(item.price)} each</span></li>)}</ul>
                <dl className="booking-price-breakdown">
                  <div><dt>Subtotal</dt><dd>{money(booking.subtotal)}</dd></div>
                  <div><dt>Discount</dt><dd>−{money(booking.discount ?? 0)}</dd></div>
                  <div><dt>Tax</dt><dd>{money(booking.tax)}</dd></div>
                  <div><dt>Service charge</dt><dd>{money(booking.serviceCharge ?? 0)}</dd></div>
                  <div><dt>Final amount</dt><dd><strong>{money(booking.totalAmount)}</strong></dd></div>
                </dl>
              </article>
            ))}
          </section>
        )}
        {resource !== "bookings" && <div className="record-fields">
          {Object.entries(record)
            .filter(([k]) => !["__v", "bookings", "email", "password", "passwordHash", "refreshHash", "resetHash"].includes(k) && !(resource === 'customers' && ['activities', 'participantCount', 'totalAmount', 'bookingStatus', 'paymentStatus'].includes(k)))
            .filter(([k]) => !["checkInStatus", "checkedInAt", "checkedInBy", "playedAt", "playedBy"].includes(k))
            .map(([k, v]) => (
              <div key={k}>
                <span>{k.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase())}</span>
                <b>
                  {displayValue(v)}
                </b>
              </div>
            ))}
        </div>}
        {resource === "bookings" && !completed && (
          <div className="record-actions">
            {record.paymentStatus === 'paid' && ['superadmin', 'manager', 'finance'].includes(role) && <form className="action-warning" onSubmit={e => { e.preventDefault(); void action('refund-request', { amount: Math.round(Number(refundAmount) * 100), reason }); }}>
              <h3>Request a refund</h3><p>Create a request for finance review. This does not cancel the reservation or send funds.</p>
              <label>Full refund amount (INR)<input type="number" readOnly value={refundAmount} /></label>
              <label>Reason<input required minLength={5} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label>
              <button type="submit" disabled={busy}>Submit refund request</button>
            </form>}
            {record.bookingStatus === "confirmed" && (
              <>
                <button disabled={busy} onClick={download}>
                  <Download size={14} /> PDF ticket
                </button>
                {["superadmin", "manager", "staff"].includes(role) && (
                  <button disabled={busy} onClick={() => action("resend")}>
                    <Mail size={14} /> Resend confirmation
                  </button>
                )}
              </>
            )}
            {["superadmin", "manager"].includes(role) &&
              ["hold", "confirmed"].includes(record.bookingStatus) &&
              attendance === "pending" && (
                <div className="action-warning">
                  <p>
                    Cancelling releases this reservation. Refunds require a
                    separate review and payment-provider action.
                  </p>
                  <button disabled={busy} onClick={() => action("cancel")}>
                    Cancel reservation
                  </button>
                </div>
              )}
          </div>
        )}
        {resource === "refunds" && !completed && ["superadmin", "finance"].includes(role) && (
          <div className="record-actions">
            {record.status === "requested" && (
              <>
                <p>
                  {record.paymentId?.provider === 'offline' ? 'Return funds to the customer at the venue, then record the completed refund with its receipt reference.' : 'Review the cancellation policy, captured payment and requested amount before approval. For online payments, approval initiates a refund through the payment provider.'}
                </p>
                {(record.paymentId?.provider === 'offline' || !record.paymentId) && <label>Refund receipt / transaction reference<input required={record.paymentId?.provider === 'offline'} minLength={3} maxLength={100} value={reference} onChange={e => setReference(e.target.value)} /><small>For venue payments, return the funds first and enter the refund reference here.</small></label>}
                <button
                  className="gold"
                  disabled={busy || (record.paymentId?.provider === 'offline' && reference.trim().length < 3)}
                  onClick={() => { if (window.confirm(record.paymentId?.provider === 'offline' ? 'Confirm the funds have already been returned to the customer?' : 'Approve and send this refund through the payment provider?')) void action("approve", reference ? { reference } : {}); }}
                >
                  <RotateCcw size={14} /> {record.paymentId?.provider === 'offline' ? 'Record completed refund' : 'Approve & initiate refund'}
                </button>
                <label>
                  Reason for rejection
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    minLength={5}
                  />
                </label>
                <button
                  disabled={busy || reason.length < 5}
                  onClick={() => action("reject", { reason })}
                >
                  Reject request
                </button>
              </>
            )}
            {record.status === "processing" && (
              <button disabled={busy} onClick={() => action("reconcile")}>
                Reconcile provider status
              </button>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="success">
            {message}
          </p>
        )}
      </section>
    </div>
  );
}
