// Product import: parsing and SSRF protection. No network needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractMetadata, parseProductUrl, isPublicAddress, safeLookup, isBotChallenge } from "../src/lib/server/metadata.ts";

const page = new URL("https://magazin.exemplu.ro/produs/casti-123");

test("JSON-LD Product wins: title, real image, price and currency", () => {
  const html = `<html><head>
    <meta property="og:title" content="OG titlu">
    <meta property="og:image" content="https://cdn.exemplu.ro/og.jpg">
    <meta property="og:site_name" content="Magazin Exemplu">
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"Căști wireless &amp; ANC","image":["/img/casti.jpg"],"offers":{"@type":"Offer","price":"1.299,99","priceCurrency":"RON"}}]}</script>
  </head></html>`;
  const m = extractMetadata(html, page);
  assert.equal(m.title, "Căști wireless & ANC");
  assert.equal(m.image, "https://magazin.exemplu.ro/img/casti.jpg");
  assert.equal(m.price, 1299.99);
  assert.equal(m.currency, "RON");
  assert.equal(m.retailer, "Magazin Exemplu");
});

test("Open Graph fallback with product price tags", () => {
  const html = `<meta property="og:title" content="Fular din lână"><meta content="//cdn.exemplu.ro/fular.webp" property="og:image">
    <meta property="product:price:amount" content="89.50"><meta property="product:price:currency" content="lei">`;
  const m = extractMetadata(html, page);
  assert.equal(m.title, "Fular din lână");
  assert.equal(m.image, "https://cdn.exemplu.ro/fular.webp");
  assert.equal(m.price, 89.5);
  assert.equal(m.currency, "RON");
  assert.equal(m.retailer, "magazin.exemplu.ro");
});

test("nothing is invented when the page has no product data", () => {
  const m = extractMetadata("<html><head><title> Pagina  mea </title></head><body><img src='/x.jpg'></body></html>", page);
  assert.equal(m.title, "Pagina mea");
  assert.equal(m.image, null);
  assert.equal(m.price, null);
  assert.equal(m.currency, null);
});

test("unsafe image schemes are dropped", () => {
  const m = extractMetadata(`<meta property="og:image" content="javascript:alert(1)">`, page);
  assert.equal(m.image, null);
});

test("URL validation refuses non-public destinations", () => {
  for (const bad of [
    "ftp://exemplu.ro/x", "file:///etc/passwd", "http://localhost/", "http://127.0.0.1/", "http://10.0.0.5/",
    "http://192.168.1.1/", "http://169.254.169.254/latest/meta-data", "http://[::1]/", "http://[fd00::1]/",
    "http://exemplu.ro:8080/", "https://user:pass@exemplu.ro/", "http://metadata.internal/", "http://100.64.0.1/",
    "http://[::ffff:127.0.0.1]/", "http://0.0.0.0/",
  ]) {
    assert.throws(() => parseProductUrl(bad), (e) => ["invalid_url", "blocked_destination"].includes(e.code), bad);
  }
  assert.equal(parseProductUrl("https://www.emag.ro/produs").hostname, "www.emag.ro");
});

test("address classification", () => {
  assert.equal(isPublicAddress("93.184.216.34"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
  for (const a of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.0.1", "169.254.1.1", "::1", "fe80::1", "fc00::1", "::ffff:10.0.0.1", "224.0.0.1"]) {
    assert.equal(isPublicAddress(a), false, a);
  }
});

test("hostnames resolving to private addresses are refused by the connection lookup", async () => {
  const result = await new Promise((resolve) => safeLookup("localhost", {}, (err, addr) => resolve({ err, addr })));
  assert.equal(result.err?.code, "EBLOCKED");
});

test("anti-bot pages (eMAG's AWS WAF captcha) are recognised, product pages are not", () => {
  const emag = `<html><head><title>eMAG Captcha</title></head><body>Am detectat trafic neobișnuit de mare din rețeaua de internet în care te afli.
    <script>const cs="awswaf-captcha",cc="aws-waf-token";AwsWafIntegration.fetch("/x")</script></body></html>`;
  assert.equal(isBotChallenge(emag), true);
  assert.equal(isBotChallenge("<html><head><title>Just a moment...</title></head></html>"), true);
  assert.equal(isBotChallenge(`<html><head><title>Căști wireless - eMAG.ro</title><meta property="og:image" content="https://cdn/x.jpg"></head></html>`), false);
});
