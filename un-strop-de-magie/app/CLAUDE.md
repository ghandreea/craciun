# Un strop de magie (Supabase version) — rules for this folder

This folder is an independent Next.js app. The root `CLAUDE.md` describes the older localStorage prototype; its "no backend" and design rules do not apply here.

- Stack: Next.js 16 (App Router), React 19, Supabase (Auth, Postgres with RLS, Storage). npm.
- All user-facing text is Romanian with correct diacritics. Avoid gendered wording where a neutral phrasing exists.
- Privacy rules live in the database (`supabase/migrations`). Never add a policy or function that lets anyone other than the buyer read reservations, or anyone read `santa_assignments` or `invitations.token_hash`. Add new protected operations as SECURITY DEFINER functions that check `auth.uid()` and membership. Change the schema with a new migration file; never edit an applied one.
- Gifts are updated with an `eq("version", v)` guard; keep that for any new write path.
- Server-side fetches of user URLs go through `src/lib/server/metadata.ts` (SSRF checks). Don't fetch user URLs any other way.
- No demo data, seeded accounts or sample gifts.
- UI: white background, teal accent (`--accent`), single-column gift list, 260 px image box with `object-fit: contain`, placeholder icon ≤ 44 px, touch targets ≥ 44 px, no horizontal scroll at 390 px.
- Before calling a change done: `npm run typecheck`, `npm run lint`, `npm test` (with `npx supabase start`), and `npm run test:e2e` against `npm start` for UI changes.
