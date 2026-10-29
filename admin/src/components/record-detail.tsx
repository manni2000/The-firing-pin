"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X, RotateCcw, Mail, Download } from "lucide-react";
import { request, API } from "@/lib/api";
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
        <div className="record-fields">
          {Object.entries(record)
            .filter(([k]) => !["__v"].includes(k))
            .map(([k, v]) => (
              <div key={k}>
                <span>{k.replace(/([A-Z])/g, " $1")}</span>
                <b>
                  {typeof v === "object"
                    ? JSON.stringify(v, null, 2)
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
