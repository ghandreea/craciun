@AGENTS.md

# Dragă Moșule — project rules

A Romanian family Christmas site: everyone writes a wish letter to Santa, relatives reserve gifts in secret, and the family runs a Secret Santa draw. One page, no backend.

## Stack and commands

- Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS v4, TypeScript.
- `npm run dev` (http://localhost:3000) · `npm run build` · `npm run lint` · `npx tsc --noEmit`
- Run the type check and lint before calling a change done. Don't drive a browser to verify; the owner checks the site in their own browser and gives feedback.
- Don't run `npm run build` while `npm run dev` is running. It can leave the dev server serving stale CSS (the page goes unstyled and white). If that happens: stop the dev server, `rm -rf .next`, start it again.

## Dependencies and security (end of every session)

- Before finishing any session, run `npm outdated next react react-dom eslint-config-next` and `npm audit`.
  - If Next.js or React has a newer version, update it (`npm install next@latest react@latest react-dom@latest` and `eslint-config-next@latest` as a dev dependency), then run `npx tsc --noEmit` and `npm run lint`.
  - Resolve every vulnerability. Try `npm audit fix` first (never `--force` without asking). If no fixed version exists upstream, add a scoped `overrides` entry in `package.json`, then rerun the audit, lint and type check.
  - Report the result (versions and audit count) to the owner.
- **Never pin** `next`, `react`, `react-dom` or `eslint-config-next` to exact versions. Use `^` ranges.
- Current override: `@typescript-eslint/typescript-estree` → `minimatch ^11.0.1` (GHSA-g3hv-75wg-m249; the latest typescript-eslint still asks for minimatch 10). Remove it once typescript-eslint depends on minimatch ≥ 11.0.1.
- Package manager is **npm** (`package-lock.json`), not pnpm.

## Architecture

- `src/app/page.tsx` renders `ClientApp`, which loads `App` with `ssr: false`. The whole app runs only in the browser because its data lives in `localStorage`. Keep it that way, or the server and client renders will disagree.
- `src/lib/store.ts` holds all types (`DB`, `Family`, `Letter`, `Wish`, `Reservation`, `Draw`), the `localStorage` load/save (key `dragamosule-v1`), and the pure domain helpers (`seedDemo`, `findPairs`, `myGiftList`, `parseUrl`…). Put domain logic here, not in components.
- `src/components/App.tsx` owns the DB state. Change data **only** through `update(fn)` or `act(fn)`. They deep-clone the DB, apply the mutation to the clone, save it and re-render. Never mutate the `db`/`f` objects you receive as props.
- Screens: `AuthScreen` (sign up / log in → code → create or join a family), then four tabs: `Compose` (my letter), `Family` (mailbox plus letter reader), `SecretSanta`, `MyGifts`. The shared letter paper is `Letter.tsx`.
- Shared UI lives in `src/components/ui.tsx`: `Button` (`default` | `primary` | `cream`), `TextButton`, `Field`, `inputCls`, `Notice`, `Status`, `Help`, `PageHeading`, `Eyebrow`, `Icon` plus the `P` icon paths. Reuse these before writing new markup.
- Don't declare components inside other components (it remounts them and drops input state). `App` uses a plain `renderApp()` function for this reason.

## Design rules

- All user-facing text is **Romanian**, with correct diacritics (ă â î ș ț, „quotes”). `<html lang="ro">`.
- Colors come only from the theme tokens in `src/app/globals.css` (`bg`, `paper`, `panel`, `ink`, `muted`, `line`, `green`, `red`, `gold`, `soft`, `softred`, `sbg`, `cream`, `mist`, `sage`, `wheat`…). Use them as Tailwind classes (`bg-panel`, `text-red`). Don't add raw hex values in components. Every token is `light-dark()`, so dark mode works automatically. A new token must define both modes.
- Type: Georgia serif (`font-serif`) for headings, letters, names and signatures; system sans for UI. Eyebrows are 11px uppercase red with letter spacing.
- Icons: inline 24×24 stroke SVGs through `<Icon d={P.x} />` (stroke 1.7, round caps). No emoji, no icon libraries.
- No gradients other than the candy-cane stripe on `.letter-paper`. No left-border cards.
- Responsive breakpoints: below `sm` (640px) everything stacks to one column, the tabs show icons above their labels, and the welcome extras are hidden. `max-[420px]`/`min-[421px]` handle small phones. The layout must work at 390px with no horizontal scroll.

## Accessibility (required)

- Use real `<button>`, `<a href>`, `<input>` with `<label>`. Never use `onClick` on a div or span.
- Touch targets are at least 44px (`min-h-11`). Icon-only buttons need an `aria-label`. Decorative SVGs get `aria-hidden`.
- Errors render through `ErrorText` (`role="alert"`). Focus rings come from the global `:focus-visible` rule (3px gold), so don't remove outlines.
- Text contrast is at least 4.5:1 in both themes.

## Product rules (privacy is the point)

- No real email is ever sent. The verification code is shown on screen, and invitations are written out for the user to send themselves.
- A letter is private until published. Family members only ever see the **published** snapshot (`letter.pub`), never the draft.
- The letter's owner never sees reservations on their own wishes (no reserve UI on your own letter). Others see only "Rezervat", never who reserved it.
- "Cadourile mele" shows only the current user's own reservations and purchases.
- Secret Santa: only the organizer configures and runs the draw; you can't draw yourself; an optional exclusion pair works both ways; you need at least 3 participants. Each person sees only their own recipient, and only after opening their envelope.
- Republishing a letter drops reservations for wishes that were removed.
- Wish links must be valid http(s) URLs (`parseUrl`). Open them with `target="_blank" rel="noopener noreferrer"`.

## Design source

The visual design comes from the "Dragă Moșule" design canvas (claude.ai artifact `f8766fff-3e23-4eb8-8245-c3c49b542427`). Match it when you add or change screens.
