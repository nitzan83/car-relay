# Car Relay v1

Hebrew-first board for opposite-direction Patagonia rental splits.

## Product
- Default `he` + RTL, `עברית / EN` toggle, Heebo.
- No login. Mobile-first board, post flow, relays, handoff checklist.
- Travelers first choose trip direction (`north_to_south` / `south_to_north`), then pickup/drop-off hubs, dates, car needs, budget, WhatsApp.
- Matching pairs open trips only when directions are opposite and A drop-off overlaps B pickup inside combined date flexibility (`exact=0`, `±1-2=2`, `±3-5=5`, `open=10`).
- Score 0–100: dates, shared handoff (+ full loop), vehicle/permit, budget.
- Secret `/manage/[token]` edits a listing. Public GETs never return `edit_token`.

## Data
- Neon Postgres via `@neondatabase/serverless`, lazy `getDb`/`ensureDb`.
- Schema bootstrap + 7 Hebrew seeds once (`app_meta.seeded_v1`).
- `trips.direction` is required. Bootstrap adds the column if missing and backfills nulls from hub latitudes.
- `USE_MEMORY_DB=true` only for tests/local without Neon.

## API
- `GET/POST /api/trips`
- `GET/PATCH/DELETE /api/trips/[id]` (mutations need edit token)
- `GET /api/manage/[token]`
- `DELETE /api/trips/seeds`
- `GET /api/health`

## UI routes
- `/` board, relays, checklist
- `/post` create + matches + manage link
- `/relay/[idA]/[idB]` shareable timeline
- `/manage/[token]` edit / matched / closed / delete
