"use client";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { request, money } from '@/lib/api';
import { useModalFocus } from '@/lib/use-modal-focus';

const sessionTime = (value: string) => new Date(value).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
export function ManualBooking({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [date, setDate] = useState('');
  const [slotId, setSlotId] = useState('');
  const [participantInput, setParticipantInput] = useState('1');
  const participants = Number(participantInput);
  const validParticipants = participantInput.trim() !== '' && Number.isInteger(participants) && participants >= 1 && participants <= 20;
  const [items, setItems] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useModalFocus(true, () => { if (!busy) onClose(); });
  const [requestKey] = useState(() => crypto.randomUUID());
  const activities = Object.entries(items).map(([activityId, value]) => ({ activityId, quantity: Number(value) })).filter(({ quantity }) => quantity > 0);
  const catalogue = useQuery({ queryKey: ['manual-activities'], queryFn: () => request('/activities') });
  const validQuantities = Object.entries(items).every(([activityId, value]) => {
    if (value.trim() === '') return true;
    const quantity = Number(value);
    const activity = catalogue.data?.data?.find((entry: any) => entry._id === activityId);
    return Number.isInteger(quantity) && quantity >= 0 && !!activity && quantity <= activity.equipmentCapacity;
  });
  const validActivities = validQuantities && activities.length > 0;
  const slots = useQuery({ queryKey: ['manual-slots', date], queryFn: () => request(`/availability/slots?date=${date}`), enabled: !!date });
  const quote = useQuery({ queryKey: ['manual-quote', date, participants, items], queryFn: () => request('/availability/quote', { method: 'POST', body: JSON.stringify({ date, participantCount: participants, activities }) }), enabled: !!date && validParticipants && validActivities });
  const total = quote.data?.data?.totalAmount;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !validParticipants || !validActivities || total == null || quote.isFetching) return;
    const fields = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      await request('/admin/bookings', { method: 'POST', body: JSON.stringify({
        slotId, participantCount: participants, activities, requestKey,
        guestDetails: { fullName: fields.get('fullName'), email: fields.get('email'), phone: fields.get('phone') },
        instructions: fields.get('instructions'), acceptTerms: true, marketingConsent: false,
        paymentReference: fields.get('paymentReference'), paymentReceived: true, expectedTotal: total,
      }) });
      onSaved();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="modal-backdrop"><form className="editor" role="dialog" aria-modal="true" aria-label="Add manual booking" onSubmit={submit}>
    <div className="panel-title"><h2>Add manual booking</h2><button type="button" onClick={onClose} disabled={busy} aria-label="Close manual booking"><X size={16} /></button></div>
    <p>For walk-in or telephone bookings paid at the venue. Capacity and current prices are checked before confirmation. All session times are in IST.</p>
    <fieldset disabled={busy} className="form-fieldset">
      <div className="edit-fields">
        <label>Guest name<input name="fullName" required minLength={2} maxLength={100} /></label>
        <label>Email<input name="email" type="email" required /></label>
        <label>Mobile number<input name="phone" type="tel" required pattern="(\+91)?[6-9][0-9]{9}" placeholder="10-digit Indian mobile number" /></label>
        <label>Participants<input type="number" value={participantInput} min={1} max={20} step={1} required onChange={e => { setParticipantInput(e.target.value); setSlotId(''); }} /></label>
        <label>Session date<input type="date" required value={date} min={new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())} onChange={e => { setDate(e.target.value); setSlotId(''); }} /></label>
        <label>Available session<select required value={slotId} onChange={e => setSlotId(e.target.value)} disabled={!date || !validParticipants || slots.isFetching}>
          <option value="">{slots.isFetching ? 'Loading sessions…' : 'Select a session'}</option>
          {slots.data?.data?.filter((s: any) => validParticipants && s.remaining >= participants).map((s: any) => <option key={s._id} value={s._id}>{sessionTime(s.start)} – {sessionTime(s.end)} · {s.remaining} places</option>)}
        </select></label>
      </div>
      {date && validParticipants && !slots.isFetching && !slots.data?.data?.some((s: any) => validParticipants && s.remaining >= participants) && <p>No sessions available for this date and group size.</p>}
      <h3>Experiences</h3>
      {catalogue.isLoading && <p>Loading experiences…</p>}
      {catalogue.data?.data?.map((a: any) => <label className="manual-activity" key={a._id}><span>{a.name}<small>From {money(a.basePrice)} · Maximum {a.equipmentCapacity} units</small></span><input type="number" aria-label={`${a.name} quantity`} min={0} max={a.equipmentCapacity} step={1} placeholder="0" value={items[a._id] ?? ''} onChange={e => setItems(previous => ({ ...previous, [a._id]: e.target.value }))} /></label>)}
      {validParticipants && validActivities && quote.data && <div className="manual-total"><span>Total to collect (including tax and service charge)</span><b>{money(total)}</b></div>}
      {quote.isFetching && <p>Updating price…</p>}
      <div className="edit-fields"><label>Receipt / transaction reference<input name="paymentReference" required minLength={3} maxLength={100} placeholder="Unique receipt number or UPI reference" /></label><label>Staff notes<textarea name="instructions" maxLength={1000} /></label></div>
      <label className="toggle-field"><input type="checkbox" required />I confirm the full amount has been received and the guest has accepted the booking terms.</label>
    </fieldset>
    {(error || slots.isError || catalogue.isError || quote.isError) && <p role="alert" className="error">{error || slots.error?.message || catalogue.error?.message || quote.error?.message}</p>}
    <div className="dialog-footer"><button type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="gold" disabled={busy || !validParticipants || !validActivities || quote.isFetching || !total || !slotId || quote.isError} type="submit">{busy ? 'Confirming…' : 'Confirm booking & record payment'}</button></div>
  </form></div>;
}
