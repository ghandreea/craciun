# Un strop de magie

Family gift wishlists: personal lists built from product links, private reservations, and Secret Santa. Web app (desktop and iPhone) on Next.js, with Supabase for sign-in, the Postgres database and private image storage. Everything runs on free tiers and needs no custom domain.

The interface is in Romanian. There are no demo accounts, sample families or sample gifts: a family starts with only the person who created it.

## How it fits together

| Part | Where | What it does |
| --- | --- | --- |
| Database schema and rules | `supabase/migrations/20261215000000_init.sql` | Tables, Row Level Security, and every protected operation as a Postgres function (invitations, reservations, Secret Santa draw, family reset and undo) |
| Product import | `src/app/api/metadata/route.ts`, `src/lib/server/metadata.ts` | Fetches a product page on the server and reads JSON‑LD Product data and Open Graph tags. Blocks private and internal addresses |
| Web app | `src/components/*` | Sign-in, onboarding, Lista mea, Familia, Rezervări, Secret Santa, Acces familie |
| Tests | `tests/` | Backend rules with real sign-ins (`npm test`), full browser run (`npm run test:e2e`) |

### Privacy and security, enforced on the server

- **Reservations**: a reservation row can only be read by the person who made it. Others get a computed `reserved` / `available` flag with no buyer identity; the gift owner gets no reservation information at all, and organizers have no bypass. A unique index allows one active reservation per gift, so two simultaneous reservations cannot both succeed.
- **Secret Santa**: the draw runs once in the database (`draw_santa_exchange`), producing a single random cycle so nobody draws themselves and everyone gives and receives exactly once. The assignments table has no read policy; `my_santa_recipient` returns only the caller's own recipient. The organizer never receives the map.
- **Invitations**: 32 random bytes, returned once to the organizer; only the SHA‑256 hash is stored and that column is not granted to the API. Bound to the recipient's verified email, valid 72 hours, revocable, one live invitation per address, and accepting twice is harmless.
- **Family reset**: removes other members (and their gifts, reservations and Secret Santa exchanges in that family) as one batch, revokes pending invitations, keeps the organizer's profile and gifts, and leaves other families untouched. Undo (7 days) restores only rows still exactly as the removal left them, so it cannot overwrite anything that changed later; old invitation links stay revoked.
- **Concurrent edits**: every gift row has a `version`. Updates must match the version they were based on; a stale save is refused and the editor reloads the newer data.
- **Images**: uploads go to a private bucket (`gift-images`, max 5 MB, images only) under `<family>/<user>/…`, readable only by members of that family through short-lived signed URLs.
- **Server fetch (SSRF)**: only http/https on ports 80/443; every DNS answer is checked and the connection is pinned to the checked public address; redirects are re-checked; 2 MB and time limits; sign-in required and rate limited.
- The browser stores only the Supabase session and two harmless UI preferences (selected family, an invitation link in progress during sign-in).

### For a SwiftUI app later

All rules live in the database, so a native app uses the same API with the [Supabase Swift SDK](https://github.com/supabase/supabase-swift): sign in with email code or Google, then call the same tables and functions (`family_members`, `member_gifts`, `reserve_gift`, `my_reservations`, `create_invitation`, `accept_invitation`, `my_santa_recipient`, …). Product import is a plain HTTPS endpoint: `POST /api/metadata` with `Authorization: Bearer <access token>` and `{"url": "…"}`. Invitation links have the form `https://<app>/#invitatie=<token>`; a native app can read the token and call `accept_invitation`.

## Setup (your part)

You need a free [Supabase](https://supabase.com) account and a free [Vercel](https://vercel.com) account (or any Node.js host). No domain and no email service are required for invitations.

### 1. Supabase project

1. Create a project in Supabase (free plan).
2. Apply the schema, either way:
   - Supabase dashboard → **SQL Editor** → paste the contents of `supabase/migrations/20261215000000_init.sql` → **Run**; or
   - from this folder: `npx supabase login`, `npx supabase link --project-ref <your-project-ref>`, `npx supabase db push`.
3. **Project Settings → API Keys**: copy the project URL and the **publishable** key (`sb_publishable_…`). Never use the secret/service key in this app.

### 2. Sign-in

Supabase's built-in email sender only delivers to members of your Supabase organization, a few emails per hour ([Supabase changelog](https://supabase.com/changelog/29370-supabase-auth-changes-to-default-email-provider)). Family members therefore need one of these:

- **Google sign-in (recommended, free, no domain).** In Google Cloud Console create an OAuth client (type "Web application") with the redirect URI shown in Supabase → **Authentication → Sign In / Providers → Google**, paste the client ID and secret there, enable it, and set `NEXT_PUBLIC_AUTH_GOOGLE=true`. Google accounts arrive with a verified email, which is what invitations check.
- **Email code.** Works out of the box for you; for everyone else add a custom SMTP sender under **Authentication → Emails → SMTP Settings** (for example [Brevo's free plan with a verified single sender](https://developers.brevo.com/docs/supabase-smtp-integration)). Then, under **Authentication → Emails → Templates → Magic Link**, make the body include the code, e.g. paste `supabase/templates/magic_link.html` (it shows `{{ .Token }}`). Do the same for **Confirm signup**.

Also in **Authentication → URL Configuration**, set **Site URL** to your deployed address (e.g. `https://un-strop-de-magie.vercel.app`) and add it to **Redirect URLs**.

### 3. Deploy on Vercel

1. Import the GitHub repository in Vercel. Set **Root Directory** to `un-strop-de-magie/app`.
2. Add environment variables (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_AUTH_GOOGLE` (`true` once Google is set up).
3. Deploy. The free `*.vercel.app` address is enough.

### 4. First use

Open the app, sign in, confirm your name and create the family. Then **Invită un membru** → enter the person's email → **Copiază linkul** and send it on WhatsApp or from your own email. The person opens the link, signs in with that same email, confirms their name and joins.

## Local development

Requires Node.js 20+ and Docker.

```sh
cd un-strop-de-magie/app
npm ci
npx supabase start          # local Postgres, Auth, Storage and Mailpit (http://127.0.0.1:54324)
cp .env.example .env.local  # then use the URL and publishable key printed by `supabase start`
npm run dev                 # http://localhost:3000
```

Sign-in codes sent locally appear in Mailpit, not in a real inbox.

Checks:

```sh
npm run typecheck && npm run lint
npm test                                  # backend rules + product import (needs `supabase start`)
npm run build && npm start &              # then, in another shell:
CHROME_PATH=/path/to/chrome npm run test:e2e   # browser acceptance run, desktop + 390 px
```
