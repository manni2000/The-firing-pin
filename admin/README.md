# The Firing Pin — arena management

Separate Next.js App Router admin, protected by API-enforced roles. Uses TanStack Query, TanStack Table, and Recharts. Metrics are real database results and remain empty until bookings exist.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Runs at http://localhost:3001. Provision the initial superadmin using explicit seed credentials; see [the backend guide](../backend/README.md). No default admin login exists. Customer accounts cannot access staff APIs.

Manage experiences, schedule rules, blocked dates, pricing, venue details, FAQs, and legal copy using form fields. Edits pass API validation and are audited. Booking/customer/payment/refund tables have server pagination and current-page CSV exports. Check-in accepts opaque decoded QR tokens and rejects duplicate scans. Camera scanning and several advanced staff workflows remain tracked in the backend implementation status.

Run `npm run build` for production. Set `NEXT_PUBLIC_API_URL` at build time and deploy independently to Vercel.

Images and gallery content are static frontend assets. The admin has no upload, replacement, deletion, or media management controls. See [the static image guide](../backend/MEDIA.md).
