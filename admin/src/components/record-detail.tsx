"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X, RotateCcw, Mail, Download } from "lucide-react";
import { request, API, money } from "@/lib/api";
import { useModalFocus } from '@/lib/use-modal-focus';
export function RecordDetail({
  resource,
  record,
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
  const refundAmount = String(record.totalAmount ?? '');
  const [reference, setReference] = useState('');
  const [completed, setCompleted] = useState(false);
  useModalFocus(true, () => { if (!busy) onClose(); });
  const client = useQueryClient();
  async function action(name: string, body: any = {}) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await request(`/admin/${resource}/${record._id}/${name}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      client.invalidateQueries();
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
        {resource === 'customers' && (
          <section className="customer-booking-history" aria-label="Customer booking summary">
            <h3>Booking history</h3>
            <p>Guns, quantities and final amounts saved with each reservation.</p>
            {!record.bookings?.length && <p>No bookings yet. This customer has signed up but has no saved reservation.</p>}
            {record.bookings?.map((booking: any) => (
              <article className="customer-booking-card" key={booking._id}>
                <div className="panel-title"><strong>{booking.bookingNumber}</strong><span className="badge">{booking.bookingStatus.replaceAll('_', ' ')}</span></div>
                <p>{booking.date} · {booking.participantCount} participants · Payment: {booking.paymentStatus.replaceAll('_', ' ')}</p>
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
        <div className="record-fields">
          {Object.entries(record)
            .filter(([k]) => !["__v", "bookings", "email", "password", "passwordHash", "refreshHash", "resetHash"].includes(k) && !(resource === 'customers' && ['activities', 'participantCount', 'totalAmount', 'bookingStatus', 'paymentStatus'].includes(k)))
            .map(([k, v]) => (
              <div key={k}>
                <span>{k.replace(/([A-Z])/g, " $1")}</span>
                <b>
                  {typeof v === "object"
                    ? JSON.stringify(v, (key, value) => ["email", "password", "passwordHash", "refreshHash", "resetHash"].includes(key) ? undefined : value, 2)
                    : String(v ?? "—")}
                </b>
              </div>
            ))}
        </div>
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
              record.checkInStatus !== "checked_in" && (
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
