# The Firing Pin — API and deployment guide

The customer website, API, and admin are independently installable applications. The API is the authority for inventory, schedules, prices, booking holds, payment status, and ticket issuance. All application source and documentation live in `frontend/`, `backend/`, and `admin/`.

## Run the website immediately

Requires Node.js 22 or 24. `npm start` runs the API against `MONGODB_URI` from `backend/.env`; it stops if that database cannot connect and never falls back to a local database. Configure valid MongoDB Atlas database credentials before starting. Run the frontend and admin separately with `npm run dev` in their directories.

The optional `npm run dev:local` explicitly starts the local MongoDB, API, frontend and admin together. This development command bypasses Atlas and stores database files in `.local/mongodb`.

Browser local storage and session storage are not used for booking data. Unsubmitted selections and checkout access context live only in memory and clear on reload. Submitted bookings remain in MongoDB; signed-in users can recover them through My Bookings. Guest checkout access must be retained through the existing booking access flow.

Alternatively, start the applications from three terminals:

```powershell
# Terminal 1, from the project root
cd backend
npm ci
npm run dev

# Terminal 2, from the project root
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev

# Terminal 3, from the project root
cd admin
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Customer: http://localhost:3000. Admin: http://localhost:3001. API: http://localhost:4000/api/v1/health.

`dev:database` starts a **persistent local MongoDB replica set**, seeds development activities and venue configuration, and runs the Express API with source watching. Local records are kept under `backend/.local/mongodb` across restarts; fallback development session secrets are also retained under the ignored `.local` directory. Do not delete or commit that directory if you want to retain accounts and bookings. The first run downloads a MongoDB binary. This is for development only; production still uses Atlas. It creates no staff account, fictional reviews, customers, or successful payments. Payment collection remains disabled.

## Persistent MongoDB Atlas and staff provisioning

If `npm run start:production` reports that MongoDB rejected the credentials, the Atlas connection in `.env` needs a valid **database user** and password, with reserved password characters URL-encoded. An Atlas website login is separate. Do not share the connection string in logs or chat. `npm start` starts the complete local stack; `npm run dev:database` starts only the local database and API. Do not run a second API process alongside either command.

Copy `.env.example` to `.env` in backend. Set `MONGODB_URI` to an Atlas replica set connection string; configure IP/network access and a database-specific user. Generate two independent random JWT secrets of at least 32 characters. Set the customer and admin origins. Set `SEED_ADMIN_EMAIL` and a unique `SEED_ADMIN_PASSWORD` of at least 12 characters, then run:

```powershell
npm run seed
npm run dev
```

The seed refuses to run in production. It inserts a superadmin only when explicit credentials are provided and does not overwrite an existing account. Remove the bootstrap password from the environment afterward. There are no default credentials. Seed data, age restrictions, hours, taxes, and legal documents require business approval before commercial use.

## Architecture and database contracts

- Next.js App Router/React customer application → versioned Express API → MongoDB/Mongoose.
- A separate Next.js admin uses the same API and cookie authentication.
- Activity prices are integer INR. Provider amounts are integer paise. Checkout snapshots prices from the server quote.
- MongoDB transactions atomically increment slot and equipment counters and create a ten-minute hold. A conditional `$expr` update enforces capacity. Transactions require a replica set; a standalone `mongod` is unsupported.
- Signup or login is required before booking and payment. Existing sessions continue directly, with the selected date, participants, and activities preserved through authentication. The API enforces authentication for holds, checkout orders, and payment verification. Previous guest-ticket access tokens remain supported for retrieving legacy tickets, but no new guest checkout is allowed.
- Slot starts/ends are UTC Date values derived from Asia/Kolkata local dates. All displayed booking times explicitly use IST. Calendar queries reflect live settings, date blocks, capacity, and cutoffs.
- Verified payments convert a valid hold to confirmed. Duplicate events do not issue extra tickets. Late payments become `payment_review` and do not consume expired inventory.
- Ticket QR contents are opaque HMAC references. Only token hashes are stored. Staff check-in changes the ticket and booking in a transaction; cancelled or used tickets are rejected.
- Mutations use Zod allowlists, cookie authentication, origin checks, role guards, rate limiting, and audit records. Password hashes and refresh/reset secrets are excluded from normal model reads. Staff APIs never expose payment credentials.

Primary relationships: User → Booking → Slot; Booking → immutable activity snapshots; Booking → Payment, Ticket, Refund. Activity equipment counters live on Slot. Venue and SiteSettings hold public venue details and scheduling rules. Content stores FAQs, pages, and legal versions; Audit stores prior and new staff edits. Payment webhook event IDs are unique.

## Payment integration

`PAYMENT_PROVIDER=disabled` is the default. The customer can explore booking choices, but paid checkout stays unavailable. There is **no fake successful production payment**.

For Razorpay sandbox, configure `PAYMENT_PROVIDER=razorpay`, `PAYMENT_MODE=test`, valid test keys, and a webhook secret. Use the provider dashboard to deliver `payment.captured` to `/api/v1/payments/webhooks/razorpay`. The raw body is verified before parsing; payment capture, amount, currency, and order are fetched and verified server-side. Frontend callbacks alone never confirm tickets. Test keys and production credentials must never be mixed. Before going live, run real provider sandbox captures/refunds, duplicate delivery, abandoned checkout, and late delivery tests.

Refund initiation uses a provider adapter, role authorization, and a processing-state lock. Uncertain network responses remain processing and require reconciliation instead of automatic financial retries. The cancellation action does not automatically issue a refund. An approved business policy is required to determine eligibility. Provider refund reconciliation is an explicit staff action.

Payment adapter interface: createOrder, verifyPayment, verifyWebhook, fetchPayment, initiateRefund, fetchRefundStatus. Cashfree is not implemented.

## Commands and verification

```powershell
# backend
npm run build
npm test

# frontend (API and frontend development servers running)
npm run build
npx playwright test

# admin
npm run build
```

Playwright uses installed Microsoft Edge by default. On Linux/macOS install Playwright Chromium and replace the channel setting in `frontend/playwright.config.ts`. Integration tests create an isolated ephemeral replica set and synthetic identities; no external charges occur.

Lockfiles pin resolved dependencies. The applications currently use Next.js 16.4.3, React 19, Tailwind 4, TypeScript 5, Express 5, Mongoose 8, Zod 4, and TanStack Query 5. Node.js 22/24 is recommended. App Router params are asynchronous. Next.js compatibility reference: https://nextjs.org/docs/app/getting-started/installation. Transaction reference: https://mongoosejs.com/docs/transactions.html.

## Deployment

1. Create two Vercel projects with root directories `frontend` and `admin`. Set build-time `NEXT_PUBLIC_API_URL=https://api.thefiringpin.in/api/v1`, plus the appropriate site/admin URL. Use `npm run build`. Connect `thefiringpin.in` and `admin.thefiringpin.in` after business approval.
2. Deploy `backend` on Render/Railway/VPS with a Node.js 22+ runtime, install with `npm ci`, build with `npm run build`, and start with `npm run start:production`. Set `NODE_ENV=production`, all required environment values, and `PORT` supplied by hosting. Point health checks to `/api/v1/health`.
3. Use Atlas, configure backups and restore tests, restrict network and database permissions, and retain the replica set transaction capability. Create database indexes before serving traffic. Do not run development seed in production.
4. Set exact HTTPS `FRONTEND_URL` and `ADMIN_URL`. Production cookies use Secure, HttpOnly, SameSite=Lax. The three sibling subdomains must remain same-site for cookie authentication. API cookies remain host-only. Configure one trusted reverse proxy; adjust the proxy count to the actual deployment topology.
6. Add optimized image files to `frontend/public/images/` and update `frontend/src/lib/media-assets.json`. Images and gallery content are static; there are no media CRUD or upload features in the backend or admin.
7. Set provider credentials through hosting secrets, configure and verify the public webhook, test sandbox flows, then deliberately switch to valid live credentials. Confirm amounts, taxes, charges, cancellation policy, and legal text first.

Sites hosting is not used because its Cloudflare Worker runtime does not support the specifically requested Express/Mongoose TCP backend. No site has been publicly deployed or custom domain changed.

## Implementation status and remaining master-prompt scope

Implemented: premium responsive public pages and a static image gallery; database-driven activity catalogue, monthly calendar and slots; quantity/participant selection; server quote; guarded checkout; authenticated accounts with rotating refresh; concurrency-protected holds; Razorpay adapter and capture verification; PDF/QR tickets; transactional check-in; separate role-protected admin with real database metrics, tables, pagination, CSV export, activity/schedule/venue/content editors, audit records; refund services; setup and deployment configuration.


Development concept images are not representations of an actual venue. No address, phone number, accreditation, customer rating, or testimonial is invented. Business identity, contact details, approved age rules, tax treatment, actual equipment/instructor resources, and legally reviewed policies must be configured before launch.

SMTP delivery is queued separately from payment confirmation. Failed email does not cancel a booking. Staff may queue a resend. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM for booking confirmations and password reset emails.
