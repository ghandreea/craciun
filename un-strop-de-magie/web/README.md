# Un strop de magie

Private family wishlists, gift reservations and Secret Santa, in Romanian. The web app keeps the existing clean interface, real product images and 260 px image areas with 44 px placeholder icons.

## Current implementation

- Sites supplies verified ChatGPT sign-in. Every family API and uploaded image additionally requires a database membership; knowing the URL is insufficient.
- D1 persists versioned family records, account/profile bindings and invitation status. R2 holds privately served uploads.
- The organizer invites an email address to a specific unclaimed family profile. A signed-in account must have that exact email to accept the single-use invitation, which expires after three days. Organizers can cancel invitations and remove member access.
- Manual delivery prepares a `mailto:` message and a secure link. The user must press Send in their email app. The UI never reports that this sent an email automatically.
- Automatic delivery uses the Resend HTTP API when a verified sender is configured. Successful API acceptance is distinguished from confirmed inbox delivery. Unknown outcomes can be retried explicitly with the original idempotency key.
- Only the authenticated member can edit their own wishlist or reservations. Recipients receive no reservation records for their own gifts; other members see availability without the buyer or occasion.
- Secret Santa assignments stay on the server. Every participant needs an accepted account before the organizer can draw. Each participant can reveal only their own recipient; the organizer cannot fetch everyone’s assignments. Draws are one-time, one-to-one, with no self assignments.
- Compare-and-swap revisions protect reservations and edits from concurrent browser changes. Browsers refresh shared state every 20 seconds when idle.
- An organizer-only setup form transfers existing browser profiles, gifts, notes and photos without deleting the local prototype copy. Test reservations and draws are intentionally not imported. The signed-in owner chooses their real profile; local persona switching is removed.
- `/ios.html` redirects to the authenticated responsive web app. The separate native SwiftUI project is an earlier local prototype and does not yet use this backend.

## Source

`app/` contains the browser interface. `worker/family.js` owns authentication checks, membership, invitations, storage and all family mutations. `worker/handler.js` serves the UI and allowlisted product metadata. `scripts/pack-worker.mjs` embeds the static UI and backend into the deployable Worker. `db/schema.ts` and immutable generated `drizzle/` migrations define D1 storage.

## Runtime configuration

Configure these in the hosting service’s **server-side environment settings**, never in source, frontend files, a ZIP, issue or chat message:

| Variable | Purpose |
| --- | --- |
| `OWNER_EMAIL` (secret) | Verified owner email permitted to initialize this family once. |
| `APP_ORIGIN` | Exact HTTPS origin used in invitation links. |
| `INVITE_SIGNING_KEY` (secret) | At least 32 cryptographically random characters. Stable between deployments. |
| `FAMILY_INVITES_ENABLED` | `true` only after external visitors can reach the sign-in shell. Initially `false`. |
| `RESEND_API_KEY` (secret, optional) | Sending-only key for the verified sending domain. |
| `INVITE_FROM` (optional) | Verified sender, e.g. `Un strop de magie <invitatii@your-domain.ro>`. |

Sites provisions the logical `DB` and `BUCKET` bindings declared in `.openai/hosting.json`; production applies the generated migrations on deployment. Keep the existing project ID and audience. Private owner-only hosting blocks external visitors **before the app**; self-serve invitations require either separate Sites viewer grants or explicit approval to expose a login-only shell. The application still denies every nonmember server-side. Do not change the audience automatically or embed family data in a public static script.

## Automatic email setup

1. Choose a domain you own and add a sending subdomain in Resend, such as `cadouri.your-domain.ro`.
2. Add the exact DNS records Resend provides and wait for verification. A personal Gmail address does not verify a sending domain.
3. Create a sending-only API key; save it as the runtime secret `RESEND_API_KEY` and set `INVITE_FROM` to a sender on that verified domain.
4. Redeploy and send a single explicitly authorized test invitation. Confirm receipt and acceptance using a separate invited account before inviting the entire family.

Official references: [Send Email](https://resend.com/docs/api-reference/emails/send-email), [Idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys).

Manual email delivery needs no domain or paid sender. It still requires external access to the authentication shell and a verified invited account.

## Product metadata

Pasting a shop link reads Open Graph, Twitter and Product JSON-LD through a same-origin, authenticated POST. Retailers and redirects are explicitly allowlisted, HTML size and request time are bounded, and user-entered values/photos take precedence. Actual product images are used; unsupported or failed images show the neutral placeholder. House and Libris examples remain supported.

## Development and validation

- `npm ci`: install development dependencies.
- `npm run db:generate`: generate migrations after schema changes; never rewrite applied SQL or journals.
- `npm test`: authorization, import, invite expiry/reuse/revocation, email binding, provider outcomes/idempotency, privacy, concurrency, Secret Santa, CSRF and private-image tests on SQLite. Provider responses are mocked; tests send no email.
- `npm run build` then `npm run validate`: build the Worker and validate its ESM export.
- `npm run dev`: local UI/metadata server. It has no production identity headers or production database; use backend tests for local account flows. Never add a development authentication bypass to the production Worker.

Runtime secrets, database contents, invitation tokens and private uploads must never be committed. A build or passing tests does not establish real inbox delivery or successful sign-in/acceptance by an external visitor.
