# Car Relay

Hebrew-first, mobile-first board for travelers to split a round-trip Patagonia rental with a group heading the other way.

## Run locally

```bash
npm install
USE_MEMORY_DB=true npm run dev
```

For Neon Postgres, set `DATABASE_URL` and leave `USE_MEMORY_DB` unset.

## Scripts

- `npm run dev` — local app
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — ESLint
- `npm run test` — Vitest
- `npm run build` — production build
