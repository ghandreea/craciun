// End-to-end acceptance run in a real browser against the local stack.
// Prerequisites: `supabase start`, `npm run build && npm start` (http://localhost:3000).
// Browser: set CHROME_PATH to a Chrome/Chromium binary, or install Playwright browsers.
// Run: npm run test:e2e   (screenshots go to $SHOTS_DIR, default ./test-results)
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import zlib from "node:zlib";
import { chromium } from "playwright";
import { latestCode, latestLink, uniq } from "../helpers.mjs";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR ?? "test-results";
mkdirSync(SHOTS, { recursive: true });

// A real 320x240 PNG (solid teal) so the upload path is exercised with an actual image.
function png(w, h) {
  const crc = (buf) => {
    let c, crcTable = [];
    for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    let x = 0xffffffff;
    for (const b of buf) x = crcTable[(x ^ b) & 0xff] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, Buffer.from([15, 118, 110]))]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const launch = () => chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

async function signIn(page, email) {
  await page.getByLabel("Adresa de e-mail").fill(email);
  const t = Date.now();
  await page.getByRole("button", { name: "Trimite e-mailul" }).click();
  await page.getByLabel("Cod de verificare").waitFor();
  await page.getByLabel("Cod de verificare").fill(await latestCode(email, t));
  await page.getByRole("button", { name: "Conectează-te" }).click();
}

// Signs in by opening the emailed link in a new tab, as a phone's mail app would.
async function signInWithLink(page, email) {
  await page.getByLabel("Adresa de e-mail").fill(email);
  const t = Date.now();
  await page.getByRole("button", { name: "Trimite e-mailul" }).click();
  await page.getByLabel("Cod de verificare").waitFor();
  const link = await latestLink(email, t);
  const next = await page.context().newPage();
  await next.goto(link);
  return next;
}

async function confirmName(page, name) {
  await page.getByLabel("Numele afișat").fill(name);
  await page.getByRole("button", { name: "Continuă" }).click();
  await page.getByText(`„${name}”`).waitFor();
  await page.getByRole("button", { name: "Da, confirm" }).click();
}

const sidebar = (page) => page.locator("aside.sidebar");

test("acceptance scenarios in the browser", { timeout: 240_000 }, async (t) => {
  const browser = await launch();
  const id = uniq();
  const ana = { email: `ana.${id}@exemplu.test`, name: "Ana" };
  const bogdan = { email: `bogdan.${id}@exemplu.test`, name: "Bogdan" };
  const carmen = { email: `carmen.${id}@exemplu.test`, name: "Carmen" };
  const intrus = { email: `intrus.${id}@exemplu.test`, name: "Intrus" };

  const desktop = { viewport: { width: 1280, height: 900 } };
  const ctxA = await browser.newContext({ ...desktop, permissions: ["clipboard-read", "clipboard-write"] });
  const A = await ctxA.newPage();
  let link;

  await t.test("a fresh family contains only its creator", async () => {
    await A.goto(APP);
    await signIn(A, ana.email);
    await confirmName(A, ana.name);
    await A.getByLabel("Numele familiei").fill("Familia Pop");
    await A.getByRole("button", { name: "Creează familia" }).click();
    await A.getByRole("heading", { name: "Lista mea" }).waitFor();
    await A.getByText("Lista ta este goală").waitFor();
    const members = sidebar(A).locator(".member-list .member-btn");
    assert.equal(await members.count(), 1);
    assert.match(await members.first().innerText(), /Ana\s*Tu/);
  });

  await t.test("“Invită un membru” is the first control at the top of the desktop sidebar, with icon and text", async () => {
    const first = sidebar(A).locator(":scope > *").first();
    assert.equal(await first.evaluate((el) => el.tagName), "BUTTON");
    assert.equal((await first.innerText()).trim(), "Invită un membru");
    assert.equal(await first.locator("svg").count(), 1);
    const btnBox = await first.boundingBox();
    const listBox = await sidebar(A).locator(".member-list").boundingBox();
    assert.ok(btnBox.y < listBox.y, "button above member list");
    await A.screenshot({ path: `${SHOTS}/01-desktop-empty-family.png` });
  });

  await t.test("automatic import failure keeps the URL and allows a title plus an uploaded image", async () => {
    await A.getByRole("button", { name: /^Adaugă (un )?cadou/ }).first().click();
    const dialog = A.getByRole("dialog");
    await dialog.getByLabel("Link produs").fill("http://127.0.0.1/produs-intern");
    await dialog.getByText("Acest link nu poate fi deschis de server.").waitFor();
    assert.equal(await dialog.getByLabel("Link produs").inputValue(), "http://127.0.0.1/produs-intern");
    assert.ok(await dialog.getByRole("img", { name: "Fără imagine" }).isVisible(), "placeholder, not an invented image");
    await dialog.getByLabel("Titlu").fill("Fular din lână");
    assert.equal(await dialog.getByLabel(/Preț/).count(), 0, "no price field");
    await dialog.locator("#g-file").setInputFiles({ name: "fular.png", mimeType: "image/png", buffer: png(320, 240) });
    await dialog.getByRole("img", { name: "Previzualizare imagine" }).waitFor();
    await dialog.getByRole("button", { name: "Salvează" }).click();
    await A.getByText("Cadoul a fost adăugat.").waitFor();
    const card = A.locator(".gift-card", { hasText: "Fular din lână" });
    await card.locator(".gift-media img").waitFor();
    const src = await card.locator(".gift-media img").getAttribute("src");
    assert.match(src, /\/storage\/v1\/object\/sign\/gift-images\//, "uploaded image is served through a signed URL");
    const fab = A.locator("button.fab");
    assert.equal((await fab.innerText()).trim(), "Adaugă un cadou în listă");
    assert.equal(await fab.evaluate((el) => getComputedStyle(el).position), "fixed");
  });

  await t.test("a gift without image shows the neutral placeholder (≤ 44 px icon) in a 260 px container", async () => {
    await A.getByRole("button", { name: /^Adaugă (un )?cadou/ }).first().click();
    const dialog = A.getByRole("dialog");
    await dialog.getByLabel("Titlu").fill("Carte de bucate");
    await dialog.getByRole("button", { name: "Salvează" }).click();
    await A.getByText("Cadoul a fost adăugat.").waitFor();
    const card = A.locator(".gift-card", { hasText: "Carte de bucate" });
    const media = await card.locator(".gift-media").boundingBox();
    assert.equal(Math.round(media.height), 260);
    const icon = await card.locator(".placeholder svg").boundingBox();
    assert.ok(icon.width <= 44 && icon.height <= 44);
    assert.equal(await A.locator(".gift-list").evaluate((el) => getComputedStyle(el).display), "grid", "grid of photo cards");
    const fit = await A.locator(".gift-card .gift-media img").first().evaluate((el) => getComputedStyle(el).objectFit);
    assert.equal(fit, "cover");
    await A.screenshot({ path: `${SHOTS}/02-desktop-my-list.png`, fullPage: true });
  });

  await t.test("an invitation is prepared and copied without any email provider", async () => {
    await sidebar(A).getByRole("button", { name: "Invită un membru" }).click();
    const dialog = A.getByRole("dialog");
    await dialog.getByLabel("Adresa de e-mail a persoanei").fill(bogdan.email);
    await dialog.getByRole("button", { name: "Creează invitația" }).click();
    await dialog.getByText("Invitație pregătită").waitFor();
    const text = await dialog.innerText();
    assert.match(text, /Nu am trimis niciun e-mail/);
    assert.doesNotMatch(text, /a fost trimis|trimis cu succes|e-mail trimis/i);
    link = await dialog.getByLabel("Link de invitație").inputValue();
    assert.match(link, /#invitatie=[A-Za-z0-9_-]{43}$/);
    await dialog.getByRole("button", { name: "Copiază linkul" }).click();
    await dialog.getByRole("button", { name: "Link copiat" }).waitFor();
    assert.equal(await A.evaluate(() => navigator.clipboard.readText()), link);
    await A.screenshot({ path: `${SHOTS}/03-invitation-prepared.png` });
    await dialog.getByRole("button", { name: "Gata" }).click();
  });

  await t.test("a different email cannot accept the invitation", async () => {
    const ctx = await browser.newContext(desktop);
    const P = await ctx.newPage();
    await P.goto(link);
    await P.getByText("Ana te-a invitat").waitFor();
    assert.ok(!P.url().includes("invitatie="), "token removed from the address bar");
    await signIn(P, intrus.email);
    await confirmName(P, intrus.name);
    await P.getByRole("button", { name: "Acceptă invitația" }).click();
    await P.getByText("Invitația este pentru altă adresă de e-mail.").waitFor();
    await P.screenshot({ path: `${SHOTS}/04-wrong-email.png` });
    await ctx.close();
  });

  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  let B = await ctxB.newPage();

  await t.test("the invited person signs in with the emailed link, confirms their name and joins (invitation kept)", async () => {
    await B.goto(link);
    await B.getByText("Ana te-a invitat").waitFor();
    const B2 = await signInWithLink(B, bogdan.email);
    await B.close();
    B = B2;
    await confirmName(B, bogdan.name);
    await B.getByText("Invitație în familie").waitFor();
    await B.getByRole("button", { name: "Acceptă invitația" }).click();
    await B.getByRole("heading", { name: "Lista mea" }).waitFor();
  });

  await t.test("the new member appears in the organizer's family automatically", async () => {
    // No reload: the sidebar refreshes by itself.
    await sidebar(A).getByRole("button", { name: /Bogdan/ }).waitFor({ timeout: 30_000 });
    assert.equal(await sidebar(A).locator(".member-list .member-btn").count(), 3); // Toată familia, Ana, Bogdan
  });

  await t.test("mobile (390 px): bottom navigation, member selector, no horizontal scroll, 44 px targets", async () => {
    await B.getByRole("link", { name: "Familia" }).click();
    await B.getByLabel("Membru").waitFor();
    await B.getByLabel("Membru").selectOption({ label: "Ana · 2 cadouri" });
    await B.locator(".gift-card", { hasText: "Fular din lână" }).waitFor();
    const overflow = await B.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `horizontal overflow ${overflow}px`);
    assert.ok(await B.locator("nav.bottomnav").isVisible());
    assert.ok(!(await B.locator("aside.sidebar").isVisible()));
    const small = await B.evaluate(() =>
      [...document.querySelectorAll("button, a, select, input:not([type=file]):not(.sr-only)")]
        .filter((el) => el.offsetParent !== null && !el.closest(".gift-meta"))
        .map((el) => ({ el: el.outerHTML.slice(0, 60), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
        .map(({ el, r }) => `${el} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    assert.deepEqual(small, []);
    await B.screenshot({ path: `${SHOTS}/05-mobile-family.png`, fullPage: true });
  });

  await t.test("reservations stay hidden from the recipient; others see only availability", async () => {
    const card = B.locator(".gift-card", { hasText: "Fular din lână" });
    await card.locator(".gift-open").click();
    await card.getByRole("dialog").getByRole("button", { name: "Rezervă" }).click();
    // The reservation dialog opens on top of the gift details.
    await B.locator("dialog[open]").last().getByRole("button", { name: "Rezervă" }).click();
    await card.locator(".gift-label", { hasText: "Rezervat de tine" }).waitFor();
    await B.keyboard.press("Escape");
    await B.locator("dialog[open]").waitFor({ state: "detached" });
    await B.getByRole("link", { name: "Rezervări" }).click();
    const rcard = B.locator(".gift-card", { hasText: "Fular din lână" });
    await rcard.locator(".gift-open").click();
    await rcard.getByRole("button", { name: "Marchează cumpărat" }).click();
    await B.getByText("Marcat ca cumpărat.").waitFor();
    await B.keyboard.press("Escape");
    await B.screenshot({ path: `${SHOTS}/06-mobile-reservations.png`, fullPage: true });

    await A.reload();
    await A.locator(".gift-card", { hasText: "Fular din lână" }).waitFor();
    const mine = await A.locator("main").innerText();
    assert.doesNotMatch(mine, /Rezervat|Cumpărat|Bogdan/);
  });

  const ctxC = await browser.newContext(desktop);
  const C = await ctxC.newPage();

  await t.test("a third member sees “Rezervat deja” without the buyer's name", async () => {
    await sidebar(A).getByRole("button", { name: "Invită un membru" }).click();
    await A.getByLabel("Adresa de e-mail a persoanei").fill(carmen.email);
    await A.getByRole("button", { name: "Creează invitația" }).click();
    const l = await A.getByLabel("Link de invitație").inputValue();
    await A.getByRole("button", { name: "Gata" }).click();
    await C.goto(l);
    await signIn(C, carmen.email);
    await confirmName(C, carmen.name);
    await C.getByRole("button", { name: "Acceptă invitația" }).click();
    await sidebar(C).getByRole("button", { name: /Ana/ }).click();
    const card = C.locator(".gift-card", { hasText: "Fular din lână" });
    await card.locator(".gift-label", { hasText: /^Rezervat$/ }).waitFor();
    await card.locator(".gift-open").click();
    await card.getByText("Rezervat deja").waitFor();
    assert.doesNotMatch(await card.innerText(), /Bogdan/);
    await C.screenshot({ path: `${SHOTS}/07-desktop-family-member.png`, fullPage: true });
  });

  await t.test("Secret Santa reveals only the current participant's recipient", async () => {
    await A.reload();
    await A.getByRole("link", { name: "Secret Santa" }).click();
    await A.getByRole("button", { name: "Schimb nou" }).click();
    await A.getByRole("dialog").getByRole("button", { name: "Creează" }).click();
    await A.getByRole("button", { name: "Fă tragerea la sorți" }).click();
    await A.getByRole("dialog").getByRole("button", { name: "Fă tragerea" }).click();
    await A.getByText("Tragerea la sorți a fost făcută").waitFor();
    await A.getByRole("button", { name: "Fă tragerea la sorți" }).waitFor({ state: "detached", timeout: 5000 });
    assert.equal(await A.getByRole("button", { name: "Fă tragerea la sorți" }).count(), 0, "cannot draw twice");
    const names = { [ana.name]: A, [bogdan.name]: B, [carmen.name]: C };
    const got = {};
    for (const [name, page] of Object.entries(names)) {
      await page.goto(`${APP}/#secret-santa`);
      await page.reload();
      await page.getByRole("button", { name: /Descoperă cui faci cadou/ }).click();
      await page.locator(".reveal").filter({ hasText: /\S/ }).waitFor();
      const r = (await page.locator(".reveal").innerText()).trim();
      assert.notEqual(r, name);
      got[name] = r;
      const others = Object.keys(names).filter((n) => n !== name && n !== r);
      const text = await page.locator("main").innerText();
      // The page lists participants, but no second "Faci cadou pentru" result.
      assert.equal((text.match(/Faci cadou pentru/g) ?? []).length, 1);
      assert.ok(others.length === 1);
    }
    assert.equal(new Set(Object.values(got)).size, 3);
    await B.screenshot({ path: `${SHOTS}/08-mobile-secret-santa.png`, fullPage: true });
    await B.getByRole("button", { name: "Vezi lista de cadouri" }).click();
    await B.locator("h1").filter({ hasText: got[bogdan.name] }).waitFor();
  });

  await t.test("removing test members persists after refresh and new sign-in", async () => {
    await A.goto(`${APP}/#acces`);
    await A.reload();
    await A.getByRole("button", { name: "Resetează familia doar la mine" }).click();
    await A.getByRole("dialog").getByRole("button", { name: "Resetează" }).click();
    await A.getByText("Familia a fost resetată").waitFor();
    await A.screenshot({ path: `${SHOTS}/09-family-access-after-reset.png`, fullPage: true });
    await A.reload();
    await sidebar(A).locator(".member-btn").first().waitFor();
    assert.equal(await sidebar(A).locator(".member-list .member-btn").count(), 1);
    await A.getByRole("link", { name: "Lista mea" }).click();
    await A.locator(".gift-card", { hasText: "Fular din lână" }).waitFor(); // organizer's gifts kept

    await B.reload();
    await B.getByRole("heading", { name: "Creează familia ta" }).waitFor();
    await ctxB.clearCookies();
    await B.evaluate(() => localStorage.clear());
    await B.goto(APP);
    await signIn(B, bogdan.email);
    await B.getByRole("heading", { name: "Creează familia ta" }).waitFor();
  });

  await browser.close();
});
