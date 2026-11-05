"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, LoaderCircle, Phone } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "./ui/button";

export function CredentialRecovery() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ fullName: string; phone: string } | null>(null);

  async function recover(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phone = String(new FormData(event.currentTarget).get("phone") ?? "");
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api<{ fullName: string; phone: string }>(
        "/auth/forgot-credentials?" + new URLSearchParams({ phone }),
      ));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to retrieve your credentials");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="credential-recovery">
      <button className="credential-recovery-toggle" type="button" aria-expanded={open} aria-controls="credential-recovery" onClick={() => setOpen(!open)}>
        Forgot credentials? <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <form id="credential-recovery" className="credential-recovery-panel" onSubmit={recover}>
          <div className="credential-recovery-heading">
            <h3>Find your account</h3>
            <p>Enter the phone number you used to register. We’ll show the details saved to your account.</p>
          </div>
          <div className="auth-field">
            <label htmlFor="recovery-phone">Registered phone number</label>
            <div className="auth-input-wrap">
              <Phone size={17} aria-hidden="true" />
              <input id="recovery-phone" name="phone" type="tel" autoComplete="tel" placeholder="Your registered phone number" required minLength={7} maxLength={30}
                onChange={() => { setResult(null); setError(""); }} />
            </div>
          </div>
          <Button className="credential-recovery-submit" variant="outline" type="submit" disabled={busy}>
            {busy ? <><LoaderCircle size={15} className="credential-recovery-spinner" aria-hidden="true" /> Finding your account…</> : <>Find my account <ArrowRight size={15} aria-hidden="true" /></>}
          </Button>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {result && <div className="credential-recovery-result" role="status">
            <p><CheckCircle2 size={15} aria-hidden="true" /> Account found</p>
            <dl><div><dt>Full name</dt><dd>{result.fullName}</dd></div><div><dt>Phone number</dt><dd>{result.phone}</dd></div></dl>
            <small>Use these details in the sign-in form above.</small>
          </div>}
        </form>
      )}
    </div>
  );
}
