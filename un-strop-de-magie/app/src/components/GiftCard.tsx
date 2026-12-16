"use client";

import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { formatPrice, retailerOf, safeHref } from "@/lib/text";
import { Icon, Modal } from "./ui";

// Signed URLs for private uploads, cached for their lifetime (1 hour, refreshed at 50 min).
const signed = new Map<string, { url: string; at: number }>();

async function signedUrl(path: string): Promise<string | null> {
  const hit = signed.get(path);
  if (hit && Date.now() - hit.at < 50 * 60_000) return hit.url;
  const { data } = await supabase().storage.from("gift-images").createSignedUrl(path, 3600);
  if (!data?.signedUrl) return null;
  signed.set(path, { url: data.signedUrl, at: Date.now() });
  return data.signedUrl;
}

export function GiftImage({ imagePath, imageUrl, alt }: { imagePath: string | null; imageUrl: string | null; alt: string }) {
  const [signedFor, setSignedFor] = useState<{ path: string; url: string | null } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!imagePath) return;
    let live = true;
    signedUrl(imagePath).then((url) => live && setSignedFor({ path: imagePath, url }));
    return () => {
      live = false;
    };
  }, [imagePath]);

  const src = imagePath ? (signedFor?.path === imagePath ? signedFor.url : null) : safeHref(imageUrl);
  if (!src || failedSrc === src) {
    return (
      <div className="placeholder" role="img" aria-label="Fără imagine">
        <Icon name="image" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- remote retailer images and signed URLs
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} />;
}

type CardGift = {
  id: string;
  title: string;
  url: string | null;
  image_url: string | null;
  image_path: string | null;
  retailer: string | null;
  price: number | null;
  currency: string | null;
  note: string | null;
  variant: string | null;
};

export function GiftCard({ gift, owner, label, status, actions }: { gift: CardGift; owner?: string; label?: string; status?: ReactNode; actions?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const href = safeHref(gift.url);
  const shop = retailerOf(gift.url, gift.retailer);
  const price = formatPrice(gift.price, gift.currency);
  return (
    <li className="gift-card">
      <button type="button" className="gift-open" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="gift-media">
          <GiftImage imagePath={gift.image_path} imageUrl={gift.image_url} alt="" />
        </span>
        {price && <span className="gift-price-tag"><span className="sr-only">Preț: </span>{price}</span>}
        {label && <span className="gift-label">{label}</span>}
        <span className="gift-body">
          {owner && <span className="gift-owner">{owner}</span>}
          <span className="gift-title">{gift.title}</span>
        </span>
      </button>
      <Modal title="Detalii cadou" open={open} onClose={() => setOpen(false)}>
        <div className="detail-media">
          <GiftImage imagePath={gift.image_path} imageUrl={gift.image_url} alt={gift.title} />
        </div>
        {owner && <div className="gift-owner">{owner}</div>}
        <h3 className="detail-title">{gift.title}</h3>
        {price && <div className="gift-price">{price}</div>}
        {gift.variant && <div className="gift-meta">{gift.variant}</div>}
        {gift.note && <div className="gift-meta">{gift.note}</div>}
        {href && (
          <a className="gift-link" href={href} target="_blank" rel="noopener noreferrer">
            <Icon name="external" />
            <span>{shop ?? "Vezi produsul"}</span>
            <span className="sr-only">(se deschide într-o filă nouă)</span>
          </a>
        )}
        {(status || actions) && (
          <div className="gift-actions">
            {status}
            {actions}
          </div>
        )}
      </Modal>
    </li>
  );
}

export function GiftSkeleton() {
  return (
    <ul className="gift-list" aria-busy="true" aria-label="Se încarcă">
      {[0, 1, 2].map((i) => (
        <li key={i} className="skeleton" style={{ height: 360 }} />
      ))}
    </ul>
  );
}

export type SortKey = "new" | "old" | "price-asc" | "price-desc" | "title";

export function filterSort<T extends { title: string; retailer: string | null; note: string | null; variant: string | null; price: number | null; created_at: string; owner_name?: string }>(
  items: T[],
  q: string,
  sort: SortKey,
): T[] {
  const needle = q.trim().toLocaleLowerCase("ro");
  const out = needle
    ? items.filter((g) => [g.title, g.retailer, g.note, g.variant, g.owner_name].some((v) => v?.toLocaleLowerCase("ro").includes(needle)))
    : [...items];
  const price = (g: T) => (g.price === null ? Number.POSITIVE_INFINITY : Number(g.price));
  out.sort((a, b) => {
    switch (sort) {
      case "old": return a.created_at.localeCompare(b.created_at);
      case "price-asc": return price(a) - price(b);
      case "price-desc": return (b.price === null ? -1 : Number(b.price)) - (a.price === null ? -1 : Number(a.price));
      case "title": return a.title.localeCompare(b.title, "ro");
      default: return b.created_at.localeCompare(a.created_at);
    }
  });
  return out;
}

export function Toolbar({ q, setQ, sort, setSort, children }: { q: string; setQ: (v: string) => void; sort: SortKey; setSort: (v: SortKey) => void; children?: ReactNode }) {
  return (
    <div className="toolbar">
      <div className="search">
        <Icon name="search" />
        <label className="sr-only" htmlFor="search">Caută</label>
        <input id="search" className="input" type="search" placeholder="Caută" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <label className="sr-only" htmlFor="sort">Sortează</label>
      <select id="sort" className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
        <option value="new">Cele mai noi</option>
        <option value="old">Cele mai vechi</option>
        <option value="price-asc">Preț crescător</option>
        <option value="price-desc">Preț descrescător</option>
        <option value="title">Alfabetic</option>
      </select>
      {children}
    </div>
  );
}
