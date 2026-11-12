export type Wish = { id: string; title: string; url: string };
export type PublishedLetter = { name: string; intro: string; wishes: Wish[] };
export type Letter = { intro: string; wishes: Wish[]; pub: PublishedLetter | null };
export type Member = { id: string; name: string; email: string; joined: boolean };
export type Reservation = { by: string; status: "reserved" | "bought" };
export type Santa = { skip: string[]; budget: string; date: string; excl: boolean; a: string; b: string };
export type Draw = { pairs: Record<string, string>; budget: string; date: string; seen: Record<string, boolean> };
export type Family = {
  id: string;
  name: string;
  code: string;
  organizer: string;
  members: Member[];
  letters: Record<string, Letter>;
  res: Record<string, Reservation>;
  santa: Santa;
  draw: Draw | null;
};
export type User = { id: string; name: string; email: string; familyId: string | null };
export type DB = {
  users: Record<string, User>;
  families: Record<string, Family>;
  session: { email: string; userId: string } | null;
};

const KEY = "dragamosule-v1";
export const INTRO =
  "Anul acesta mi-ar aduce bucurie câteva lucruri alese cu drag. Am lăsat aici câteva idei pentru tine:";

export const emptyDb = (): DB => ({ users: {}, families: {}, session: null });

export function loadDb(): DB {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (d && d.users && d.families) {
      if (d.session && !getFamily(d)) d.session = null;
      return d;
    }
  } catch {}
  return emptyDb();
}

export function saveDb(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {}
}

export function clearDb() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

export const uid = () => Math.random().toString(36).slice(2, 9);

export function rnd(n: number) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return Math.floor((a[0] / 4294967296) * n);
}

export function shuffle<T>(v: T[]): T[] {
  const r = [...v];
  for (let i = r.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export const newCode = () => String(100000 + rnd(900000));

export function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** "" for empty input, null for invalid, otherwise a normalized http(s) URL. */
export function parseUrl(raw: string): string | null {
  if (!raw.trim()) return "";
  let u = raw.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u;
  try {
    const p = new URL(u);
    return ["https:", "http:"].includes(p.protocol) && p.hostname.includes(".") ? p.href : null;
  } catch {
    return null;
  }
}

export const isBookish = (t: string) => /carte|roman|book|pictur/i.test(t);

export const getUser = (db: DB) => (db.session ? (db.users[db.session.email] ?? null) : null);

export function getFamily(db: DB) {
  const u = getUser(db);
  return u?.familyId ? (db.families[u.familyId] ?? null) : null;
}

export function ensureLetter(f: Family, id: string): Letter {
  if (!f.letters[id]) f.letters[id] = { intro: INTRO, wishes: [], pub: null };
  return f.letters[id];
}

export const letterOf = (f: Family, id: string): Letter =>
  f.letters[id] ?? { intro: INTRO, wishes: [], pub: null };

export const pubOf = (f: Family, id: string) => f.letters[id]?.pub ?? null;

export const memberOf = (f: Family, id: string) => f.members.find((m) => m.id === id);

export function isDirty(f: Family, me: string) {
  const m = memberOf(f, me)!;
  const l = letterOf(f, me);
  const p = l.pub;
  return !p || JSON.stringify([m.name, l.intro, l.wishes]) !== JSON.stringify([p.name, p.intro, p.wishes]);
}

export type MyGift = { m: Member; p: PublishedLetter; w: Wish; r: Reservation };

export function myGiftList(f: Family, me: string): MyGift[] {
  const out: MyGift[] = [];
  f.members.forEach((m) => {
    const p = pubOf(f, m.id);
    p?.wishes.forEach((w) => {
      const r = f.res[w.id];
      if (r && r.by === me) out.push({ m, p, w, r });
    });
  });
  return out;
}

export function newFamily(db: DB, name: string, org: User): Family {
  const id = uid();
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "MOS-";
  for (let i = 0; i < 4; i++) code += A[rnd(A.length)];
  const f: Family = {
    id,
    name,
    code,
    organizer: org.id,
    members: [{ id: org.id, name: org.name, email: org.email, joined: true }],
    letters: {},
    res: {},
    santa: { skip: [], budget: "150", date: "2026-12-25", excl: false, a: "", b: "" },
    draw: null,
  };
  db.families[id] = f;
  return f;
}

export function joinFamily(f: Family, u: User) {
  const m = f.members.find((x) => x.email.toLowerCase() === u.email);
  if (m) {
    u.id = m.id;
    m.joined = true;
  } else f.members.push({ id: u.id, name: u.name, email: u.email, joined: true });
  u.familyId = f.id;
}

export function seedDemo(db: DB, name: string) {
  const email = "demo@exemplu.ro";
  let u = db.users[email];
  if (!u) {
    u = { id: "me-demo", name: name.trim() || "Andreea", email, familyId: null };
    db.users[email] = u;
    const f = newFamily(db, "Familia noastră", u);
    f.code = "MOS2026";
    u.familyId = f.id;
    const add = (id: string, n: string, intro: string, w: [string, string?][]) => {
      f.members.push({ id, name: n, email: id + "@exemplu.ro", joined: false });
      const ws = w.map((x, i) => ({ id: id + i, title: x[0], url: x[1] || "" }));
      f.letters[id] = { intro, wishes: ws, pub: { name: n, intro, wishes: structuredClone(ws) } };
    };
    add("radu", "Radu", "Pentru un Crăciun cu muzică bună și timp petrecut împreună, mi-aș dori:", [
      ["Căști pentru muzică"],
      ["O seară de jocuri în familie"],
    ]);
    add("ioana", "Ioana", "Dragă Moșule, am pregătit câteva dorințe pentru un an cu mai mult timp pentru mine:", [
      ["Un set LEGO cu flori", "https://www.lego.com/ro-ro"],
      ["O carte bună pentru vacanță", "https://carturesti.ro/"],
      ["O excursie la munte împreună"],
    ]);
    add("alex", "Alex", "Anul acesta am o listă scurtă. Mi-ar plăcea foarte mult:", [
      ["Un set de construcție LEGO", "https://www.lego.com/ro-ro"],
      ["Un joc de societate"],
    ]);
    add("elena", "Elena", "Mi-ar aduce bucurie câteva lucruri simple și frumoase:", [
      ["Un fular moale, verde"],
      ["O după-amiază la atelierul de ceramică"],
    ]);
    f.members.push({ id: "matei", name: "Matei", email: "matei@exemplu.ro", joined: false });
    f.res["ioana1"] = { by: "radu", status: "reserved" };
  }
  db.session = { email, userId: u.id };
}

export function findPairs(ids: string[], ex: Set<string>): Record<string, string> | null {
  const pairs: Record<string, string> = {};
  const taken = new Set<string>();
  const go = (i: number): boolean => {
    if (i === ids.length) return true;
    for (const r of shuffle(ids)) {
      if (r === ids[i] || taken.has(r) || ex.has(ids[i] + ":" + r)) continue;
      pairs[ids[i]] = r;
      taken.add(r);
      if (go(i + 1)) return true;
      taken.delete(r);
      delete pairs[ids[i]];
    }
    return false;
  };
  return go(0) ? pairs : null;
}
