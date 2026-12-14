# Un strop de magie

Private family wishlists, gift reservations and Secret Santa, in Romanian. The responsive browser interface uses real product images and neutral placeholders with 260 px image areas and icons no larger than 44 px.

## Joining the app

1. Sign in through the existing Sites / ChatGPT integration.
2. Confirm your own display name once.
3. Accept a pending email invitation or create a named private family.
4. Open your own wishlist and add a first gift.

The organizer enters only an email address. No pre-created person is selected and no member profile exists before acceptance. An invited person can enter from the email link or find their pending invitations after signing in directly. Acceptance creates their personal profile and opens their empty wishlist. One account may belong to multiple families; the family switcher controls the active context.

Existing account grants upgrade once through an authenticated POST. This preserves family documents, gift ownership, reservations, birthdays, old private-image URLs and the authenticated member's original identity. Existing profiles without a connected account remain separate managed lists. Organizers can add or edit a managed list, including a child's list, without creating an account. They cannot edit another connected member's wishes. No profile is adopted by matching a name.

## Removing test profiles

In **Acces familie**, the organizer can choose **Șterge ceilalți membri** to retain only their signed-in profile and its gifts. The server removes the other family memberships and lists, their gifts, reservations and Secret Santa groups, and cancels existing invitation links. It leaves accounts and records belonging to other families untouched. Old, unmigrated grants are disabled so deleted test profiles cannot return on the next sign-in.

The operation and its recovery snapshot are saved atomically with a family revision check. **Anulează ultima ștergere** restores the previous family records and memberships until a later family edit makes recovery unsafe; cancelled invitation links stay cancelled. Recovery data is server-only and never appears in family responses. After cleanup, there is no demo seeding: profiles are added only when invited people sign in, confirm their own name and accept, or when an organizer explicitly creates a managed list.

## Invitations

Invitations are bound to a verified email, expire after three days, and can be cancelled by the organizer. Tokens are hashed in D1 and travel in a URL fragment. A signed-in recipient with that verified email may also accept a pending invitation from their inbox in the app without copying the token. Repeated and concurrent acceptance cannot duplicate the person or overwrite another joining member.

When a verified Resend sender is configured, the app sends through its HTTP API, uses an idempotency key and distinguishes provider acceptance from inbox receipt. Without a configured sender, the form prepares an email and secure link; the organizer explicitly sends it from their own email app. Preparing that message never reports an automatic send. Tests do not send email.

## Authorization and storage

Sites supplies trusted request identity headers. Every family API and uploaded photo also requires the visitor's membership in that exact family. Family documents and assignments stay in D1; uploaded photos stay in R2 behind authenticated routes scoped to the family. Memberships and global account profiles are separate records.

Each person can change only their own wishes and reservations. Organizers additionally manage unclaimed lists. Recipients receive no reservation records for their own gifts; other members see availability without the buyer or occasion. Family revisions use compare-and-swap updates to prevent lost writes and double reservations.

Secret Santa uses accepted members only. Only its organizer can draw once, with one-to-one assignments and no self-assignment. A participant can reveal only their own recipient; the complete mapping never reaches the browser.

A migrated legacy grant is marked atomically so revocation cannot be undone by another sign-in. New-family creation does not grant access to existing families. SQL migrations are schema-only and append-only; application-level account upgrades are bounded and authenticated.

## Source and build

- `app/`: browser UI and account-first onboarding.
- `worker/family.js`: profiles, memberships, invitations, private storage and authorization.
- `worker/handler.js`: static shell and authenticated, allowlisted product metadata.
- `db/schema.ts`, `drizzle/`: schema and immutable generated migrations.
- `scripts/pack-worker.mjs`: embed the UI and backend into a Worker ES module.

```sh
npm ci
npm test
npm run build
npm run validate
```

Generate new migrations with `npm run db:generate` after schema changes. Never edit applied SQL, snapshots or journal entries. Sites provisions `DB` and `BUCKET` from `.openai/hosting.json` and applies pending migrations during publishing. Preserve the existing Site ID and audience.

## Runtime configuration

Save values in server-side hosting settings. Never commit secrets, live family documents, invitation tokens or private uploads.

| Variable | Purpose |
| --- | --- |
| `APP_ORIGIN` | Exact HTTPS origin for invitation links. |
| `INVITE_SIGNING_KEY` (secret) | Stable, cryptographically random secret of at least 32 characters. |
| `FAMILY_INVITES_ENABLED` | `true` when visitors can reach the sign-in shell. |
| `RESEND_API_KEY` (optional secret) | Sending-only key for a verified sender domain. |
| `INVITE_FROM` (optional) | Sender on that verified domain. |
| `OWNER_EMAIL` (legacy secret) | Retained from the original owner-only setup; no longer used to authorize new accounts or family creation. |

For automatic email, verify a sending domain and its DNS records in Resend, configure the two optional email values, then redeploy. Verify a real, explicitly authorized test recipient before claiming inbox delivery. Official docs: [Send Email](https://resend.com/docs/api-reference/emails/send-email), [Idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys).

The separate native SwiftUI project is an earlier local prototype. It does not yet use this server or account flow. `/ios.html` redirects to the responsive authenticated web app.

## Validation and local preview

`npm test` runs 27 SQLite-backed tests covering fresh accounts, family creation, direct and linked invitations, private profile creation, replay/concurrent acceptance, existing-data upgrade, removed-member access, multiple-family isolation, reservations, images, CSRF, Secret Santa and provider failures. Provider responses are mocked.

`npm run dev` runs the local Node server. Without explicit test configuration, it has no production identity, credentials or records. Browser QA can opt into disposable fixture identities by creating the ignored file `.sites-runtime/qa-enabled` with the value `on`. Only the development server reads that switch and adds a visible test banner. Its in-memory database applies all migrations. The production Worker never imports the fixture server, accepts a fixture cookie, or serves its test routes.

Local fixture QA is not proof of external ChatGPT sign-in or inbox receipt. Verify the hosted owner's preserved data and anonymous access rejection after deployment. An external invited person's account is required to verify their real sign-in and acceptance.
