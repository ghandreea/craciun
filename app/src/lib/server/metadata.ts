// Server-side product metadata import with SSRF protection.
//
// * Only http/https on ports 80/443, no credentials in the URL.
// * Every hostname is resolved and every address checked; the connection is pinned
//   to the checked address (no DNS rebinding between check and connect).
// * Redirects are followed manually (max 5) and each hop is checked again.
// * Response size and time are capped. Only HTML is parsed.
// * Nothing is invented: fields that are not present in the page stay null.

import { lookup as dnsLookup } from "node:dns";
import type { LookupAddress } from "node:dns";
import ipaddr from "ipaddr.js";
import { Agent, fetch as undiciFetch } from "undici";

export type ProductMetadata = {
  url: string;
  title: string | null;
  image: string | null;
  retailer: string | null;
  price: number | null;
  currency: string | null;
};

export type MetadataErrorCode =
  | "invalid_url"
  | "blocked_destination"
  | "fetch_failed"
  | "not_html"
  | "too_large"
  | "timeout"
  | "http_error"
  | "shop_blocked";

export class MetadataError extends Error {
  code: MetadataErrorCode;
  constructor(code: MetadataErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;

export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  let ip = ipaddr.parse(address);
  if (ip.kind() === "ipv6" && (ip as ipaddr.IPv6).isIPv4MappedAddress()) {
    ip = (ip as ipaddr.IPv6).toIPv4Address();
  }
  // "unicast" is the only range that is globally routable; everything else
  // (private, loopback, linkLocal, uniqueLocal, carrierGradeNat, reserved,
  // multicast, broadcast, unspecified, 6to4/teredo wrappers…) is refused.
  return ip.range() === "unicast";
}

export function parseProductUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new MetadataError("invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new MetadataError("invalid_url");
  if (url.username || url.password) throw new MetadataError("invalid_url");
  if (url.port && url.port !== "80" && url.port !== "443") throw new MetadataError("blocked_destination");
  if (url.href.length > 2048) throw new MetadataError("invalid_url");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new MetadataError("blocked_destination");
  }
  if (ipaddr.isValid(host) && !isPublicAddress(host)) throw new MetadataError("blocked_destination");
  return url;
}

type LookupCb = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

// DNS lookup that refuses non-public answers. Used by the HTTP agent for every connection.
export function safeLookup(hostname: string, options: object, callback: LookupCb) {
  dnsLookup(hostname, { all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const list = addresses as LookupAddress[];
    if (!list.length || list.some((a) => !isPublicAddress(a.address))) {
      const e = new Error("blocked_destination") as NodeJS.ErrnoException;
      e.code = "EBLOCKED";
      return callback(e, "", 0);
    }
    const opts = options as { all?: boolean };
    if (opts.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

const agent = new Agent({
  connect: { lookup: safeLookup as never, timeout: TIMEOUT_MS },
  headersTimeout: TIMEOUT_MS,
  bodyTimeout: TIMEOUT_MS,
});

async function readLimited(body: AsyncIterable<Uint8Array> | null): Promise<string> {
  if (!body) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of body) {
    total += chunk.byteLength;
    if (total > MAX_BYTES) break; // enough of the <head> is in the first 2 MB
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const PREVIEW_UA = "Mozilla/5.0 (compatible; UnStropDeMagie/1.0; link preview)";

function get(url: URL, ua: string, signal: AbortSignal) {
  return undiciFetch(url, {
    dispatcher: agent,
    redirect: "manual",
    signal,
    headers: {
      "user-agent": ua,
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "accept-language": "ro-RO,ro;q=0.9,en-US;q=0.8,en;q=0.7",
      "upgrade-insecure-requests": "1",
    },
  });
}

// Anti-bot pages (AWS WAF, Cloudflare, Akamai, DataDome…) that some shops, eMAG among them,
// serve to servers instead of the product page. Reading them would import "Captcha" as a title.
// We don't try to get past them: the person adds the photo themselves instead.
const BLOCK_STATUSES = [401, 403, 406, 429, 503, 511];

export function isBotChallenge(html: string): boolean {
  const head = html.slice(0, 20_000);
  if (/awswaf|aws-waf-token|AwsWafIntegration|cf-chl-|challenge-platform|_Incapsula_Resource|captcha-delivery\.com|geo\.captcha-delivery/i.test(head)) return true;
  const title = head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  return /captcha|just a moment|attention required|access denied|verificare de securitate/i.test(title);
}

export async function fetchHtml(start: URL): Promise<{ html: string; finalUrl: URL }> {
  let url = start;
  const deadline = AbortSignal.timeout(TIMEOUT_MS * 2);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res;
    try {
      res = await get(url, BROWSER_UA, deadline);
      // Some shops refuse browser-like clients that don't run scripts but still serve link previews.
      if (BLOCK_STATUSES.includes(res.status)) {
        await res.body?.cancel();
        res = await get(url, PREVIEW_UA, deadline);
      }
    } catch (e) {
      const msg = String((e as Error)?.cause ?? e);
      if (msg.includes("blocked_destination") || msg.includes("EBLOCKED")) throw new MetadataError("blocked_destination");
      if (!((e as Error)?.name === "TimeoutError" || msg.includes("Timeout"))) throw new MetadataError("fetch_failed", msg.slice(0, 200));
      if ((e as Error)?.name === "TimeoutError" || msg.includes("Timeout")) throw new MetadataError("timeout");
      throw new MetadataError("fetch_failed");
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      await res.body?.cancel();
      if (!loc) throw new MetadataError("fetch_failed");
      url = parseProductUrl(new URL(loc, url).href);
      continue;
    }
    if (!res.ok) {
      const challenge = BLOCK_STATUSES.includes(res.status);
      await res.body?.cancel();
      throw new MetadataError(challenge ? "shop_blocked" : "http_error", String(res.status));
    }
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) {
      await res.body?.cancel();
      throw new MetadataError("not_html");
    }
    const html = await readLimited(res.body as AsyncIterable<Uint8Array> | null);
    if (isBotChallenge(html)) throw new MetadataError("shop_blocked", "challenge page");
    return { html, finalUrl: url };
  }
  throw new MetadataError("fetch_failed");
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  if (!m) return null;
  return decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
}

function metaMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attr(tag, "property") ?? attr(tag, "name") ?? attr(tag, "itemprop"))?.toLowerCase();
    const content = attr(tag, "content");
    if (key && content && !map.has(key)) map.set(key, content.trim());
  }
  return map;
}

type Json = unknown;

function* walk(node: Json): Generator<Record<string, Json>> {
  if (Array.isArray(node)) {
    for (const n of node) yield* walk(n);
  } else if (node && typeof node === "object") {
    const o = node as Record<string, Json>;
    yield o;
    if (o["@graph"]) yield* walk(o["@graph"]);
    for (const k of ["mainEntity", "itemOffered", "hasVariant"]) if (o[k]) yield* walk(o[k]);
  }
}

function isType(o: Record<string, Json>, t: string): boolean {
  const type = o["@type"];
  return Array.isArray(type) ? type.includes(t) : type === t;
}

function firstString(v: Json): string | null {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    for (const x of v) {
      const s = firstString(x);
      if (s) return s;
    }
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, Json>;
    return firstString(o.url ?? o.contentUrl ?? o["@id"] ?? null);
  }
  return null;
}

function parsePrice(v: Json): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/[^\d.,]/g, "");
  if (!s) return null;
  // "1.299,99" (ro) vs "1,299.99" (en) vs "1299,99"
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function normCurrency(v: Json): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().toUpperCase();
  if (s === "LEI" || s === "LEU") return "RON";
  if (s === "€") return "EUR";
  if (s === "$") return "USD";
  return /^[A-Z]{3}$/.test(s) ? s : null;
}

function absolute(u: string | null, base: URL): string | null {
  if (!u) return null;
  try {
    const abs = new URL(u.trim(), base);
    if (abs.protocol !== "https:" && abs.protocol !== "http:") return null;
    return abs.href.length <= 2048 ? abs.href : null;
  } catch {
    return null;
  }
}

function clean(s: string | null | undefined, max: number): string | null {
  if (!s) return null;
  const t = decodeEntities(s).replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

function retailerFromHost(url: URL): string {
  return url.hostname.replace(/^www\./, "");
}

// <link rel="image_src" href> or an element with itemprop="image" (content or src).
function linkImage(html: string): string | null {
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (/\brel\s*=\s*["']?image_src\b/i.test(m[0])) {
      const h = m[0].match(/\bhref\s*=\s*["']([^"']+)["']/i);
      if (h) return decodeEntities(h[1]);
    }
  }
  for (const m of html.matchAll(/<(?:meta|img|link)\b[^>]*\bitemprop\s*=\s*["']image["'][^>]*>/gi)) {
    const h = m[0].match(/\b(?:content|src|href)\s*=\s*["']([^"']+)["']/i);
    if (h && !h[1].startsWith("data:")) return decodeEntities(h[1]);
  }
  return null;
}

export function extractMetadata(html: string, pageUrl: URL): ProductMetadata {
  const meta = metaMap(html);
  let title: string | null = null;
  let image: string | null = null;
  let price: number | null = null;
  let currency: string | null = null;
  let retailer: string | null = null;

  // 1) JSON-LD Product
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: Json;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    for (const o of walk(data)) {
      if (isType(o, "Organization") && !retailer && typeof o.name === "string") retailer = o.name;
      if (!(isType(o, "Product") || isType(o, "ProductGroup"))) continue;
      title ??= typeof o.name === "string" ? o.name : null;
      image ??= firstString(o.image ?? null);
      const offers = o.offers ? [...walk(o.offers)] : [];
      for (const off of offers) {
        const p = parsePrice(off.price ?? off.lowPrice ?? (off.priceSpecification as Record<string, Json> | undefined)?.price ?? null);
        if (p !== null && price === null) {
          price = p;
          currency = normCurrency(off.priceCurrency ?? (off.priceSpecification as Record<string, Json> | undefined)?.priceCurrency ?? null);
        }
        const seller = off.seller as Record<string, Json> | undefined;
        if (!retailer && seller && typeof seller.name === "string") retailer = seller.name;
      }
      if (o.brand && !retailer) {
        // brand is not the retailer; ignore on purpose
      }
    }
  }

  // 2) Open Graph / product meta
  title ??= meta.get("og:title") ?? meta.get("twitter:title") ?? null;
  image ??= meta.get("og:image:secure_url") ?? meta.get("og:image") ?? meta.get("og:image:url") ?? meta.get("twitter:image") ?? meta.get("twitter:image:src") ?? null;
  if (price === null) {
    price = parsePrice(meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("price") ?? null);
    if (price !== null) currency = normCurrency(meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? meta.get("pricecurrency") ?? null);
  }
  retailer ??= meta.get("og:site_name") ?? null;
  image ??= linkImage(html);

  // 3) <title> as the last resort for the title only
  if (!title) {
    const t = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    title = t ? t[1] : null;
  }

  return {
    url: pageUrl.href,
    title: clean(title, 300),
    image: absolute(image, pageUrl),
    retailer: clean(retailer, 120) ?? retailerFromHost(pageUrl),
    price,
    currency: price === null ? null : currency,
  };
}

export async function importProduct(raw: string): Promise<ProductMetadata> {
  const url = parseProductUrl(raw);
  const { html, finalUrl } = await fetchHtml(url);
  const data = extractMetadata(html, finalUrl);
  // Keep the address the person pasted; the final URL is only used to resolve relative links.
  return { ...data, url: url.href };
}
