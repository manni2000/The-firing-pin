# The Firing Pin — customer website

Next.js App Router, TypeScript, Tailwind 4, Radix/shadcn-style UI primitives, Lucide, Motion, React Hook Form, Zod, TanStack Query, and Zustand.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Runs at http://localhost:3000. Start the backend as described in [the API setup guide](../backend/README.md). The website displays empty/error states if the API is unavailable; it never substitutes fabricated booking data.

`npm run build` creates the production build. `npm start` serves it. `npx playwright test` runs the browser flow checks while customer and backend development servers are running. Microsoft Edge is the default test browser on this workstation.

The homepage uses a charcoal/gold design with eleven distinct optimized static visuals in `public/images/`. Image placements, activity illustrations, and gallery content are configured in `src/lib/media-assets.json`, without a database or image-management API. Generated venue imagery is labelled illustrative. Prices and schedules still come from the API. See [the static image guide](../backend/MEDIA.md).

Do not enable payments without completing the business setup and launch requirements in [backend/README.md](../backend/README.md).
