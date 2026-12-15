"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { errorText } from "@/lib/text";
import type { Gift } from "@/lib/types";
import { ErrorText, Icon, Modal, Spinner } from "./ui";
import { GiftImage } from "./GiftCard";

type Form = {
  title: string;
  url: string;
  image_url: string | null;
  image_path: string | null;
  retailer: string;
  price: string;
  currency: string;
  note: string;
  variant: string;
};

const empty: Form = { title: "", url: "", image_url: null, image_path: null, retailer: "", price: "", currency: "RON", note: "", variant: "" };

function fromGift(g: Gift): Form {
  return {
    title: g.title,
    url: g.url ?? "",
    image_url: g.image_url,
    image_path: g.image_path,
    retailer: g.retailer ?? "",
    price: g.price === null ? "" : String(g.price).replace(".", ","),
    currency: g.currency ?? "RON",
    note: g.note ?? "",
    variant: g.variant ?? "",
  };
}

const CURRENCIES = ["RON", "EUR", "USD", "GBP", "HUF", "BGN", "MDL"];
const MAX_UPLOAD = 5 * 1024 * 1024;

type Props = { familyId: string; userId: string; gift: Gift | null; onClose: () => void; onSaved: (message: string) => void };

export function GiftEditor({ open, ...props }: Props & { open: boolean }) {
  return (
    <Modal title={props.gift ? "Editează cadoul" : "Adaugă cadou"} open={open} onClose={props.onClose} raw>
      {open && <GiftEditorBody key={props.gift?.id ?? "new"} {...props} />}
    </Modal>
  );
}

function GiftEditorBody({ familyId, userId, gift, onClose, onSaved }: Props) {
  const [form, setForm] = useState<Form>(() => (gift ? fromGift(gift) : empty));
  const [version, setVersion] = useState<number | null>(gift?.version ?? null);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewFailed, setPreviewFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const set = (k: keyof Form, v: string | null) => setForm((f) => ({ ...f, [k]: v }));

  async function importUrl() {
    setError("");
    setImportMsg(null);
    const url = form.url.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError(errorText("invalid_url"));
      return;
    }
    setImporting(true);
    try {
      const { data } = await supabase().auth.getSession();
      const res = await fetch("/api/metadata", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ url }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImportMsg({ kind: "warn", text: `${errorText(body.error ?? "fetch_failed")} Linkul a rămas salvat. Completează detaliile manual și, dacă vrei, încarcă o imagine.` });
        return;
      }
      setPreviewFailed(false);
      setForm((f) => ({
        ...f,
        title: body.title ?? f.title,
        image_url: body.image ?? f.image_url,
        image_path: body.image ? null : f.image_path,
        retailer: body.retailer ?? f.retailer,
        price: body.price !== null && body.price !== undefined ? String(body.price).replace(".", ",") : f.price,
        currency: body.currency ?? f.currency,
      }));
      if (body.image) setFile(null);
      const missing = [!body.title && "titlul", !body.image && "imaginea", body.price === null && "prețul"].filter(Boolean);
      setImportMsg(
        missing.length
          ? { kind: "warn", text: `Am preluat ce era disponibil. Lipsește ${missing.join(", ")}; poți completa manual.` }
          : { kind: "ok", text: "Detaliile au fost preluate. Verifică-le înainte de a salva." },
      );
    } catch {
      setImportMsg({ kind: "warn", text: `${errorText("fetch_failed")} Linkul a rămas salvat. Completează detaliile manual.` });
    } finally {
      setImporting(false);
    }
  }

  function pickFile(f: File | null) {
    setError("");
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
      setError("Alege o imagine PNG, JPEG, WebP sau GIF.");
      return;
    }
    if (f.size > MAX_UPLOAD) {
      setError("Imaginea poate avea cel mult 5 MB.");
      return;
    }
    setFile(f);
  }

  function removeImage() {
    setFile(null);
    setForm((f) => ({ ...f, image_url: null, image_path: null }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const title = form.title.trim();
    if (!title) {
      setError("Scrie un titlu pentru cadou.");
      return;
    }
    const url = form.url.trim();
    if (url && !/^https?:\/\/[^\s]+$/i.test(url)) {
      setError(errorText("invalid_url"));
      return;
    }
    let price: number | null = null;
    if (form.price.trim()) {
      price = Number(form.price.trim().replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
      if (!Number.isFinite(price) || price < 0) {
        setError("Prețul trebuie să fie un număr pozitiv.");
        return;
      }
      price = Math.round(price * 100) / 100;
    }
    setSaving(true);
    try {
      const sb = supabase();
      let image_path = form.image_path;
      let image_url = form.image_url;
      if (file) {
        const ext = file.type.split("/")[1].replace("jpeg", "jpg");
        const path = `${familyId}/${userId}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("gift-images").upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw new Error("upload_failed");
        image_path = path;
        image_url = null;
      }
      const row = {
        title,
        url: url || null,
        image_url,
        image_path,
        retailer: form.retailer.trim() || null,
        price,
        currency: price === null ? null : form.currency,
        note: form.note.trim() || null,
        variant: form.variant.trim() || null,
      };
      if (gift && version !== null) {
        const { data, error: err } = await sb.from("gifts").update(row).eq("id", gift.id).eq("version", version).select();
        if (err) throw err;
        if (!data.length) {
          const { data: latest } = await sb.from("gifts").select("*").eq("id", gift.id).single();
          if (latest) {
            setForm(fromGift(latest as Gift));
            setVersion((latest as Gift).version);
          }
          setError(errorText("stale"));
          return;
        }
        onSaved("Cadoul a fost actualizat.");
      } else {
        const { error: err } = await sb.from("gifts").insert({ ...row, family_id: familyId, owner_id: userId });
        if (err) throw err;
        onSaved("Cadoul a fost adăugat.");
      }
    } catch (err) {
      setError((err as Error).message === "upload_failed" ? "Imaginea nu a putut fi încărcată." : errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const hasImage = Boolean(filePreview || form.image_url || form.image_path);

  return (
    <>
    <div className="modal-body">
      <form id="gift-form" className="stack" onSubmit={save} noValidate>
        <div className="field">
          <label htmlFor="g-url">Link produs</label>
          <div className="link-box">
            <input id="g-url" className="input" type="url" inputMode="url" autoComplete="off" placeholder="https://…" value={form.url} onChange={(e) => set("url", e.target.value)} />
            <button type="button" className="btn" onClick={importUrl} disabled={importing || !form.url.trim()}>
              {importing ? <Spinner /> : "Importă"}
            </button>
          </div>
          {importing && <span className="hint" role="status">Se preiau detaliile produsului…</span>}
        </div>
        {importMsg && <div className={`notice ${importMsg.kind === "ok" ? "notice-ok" : "notice-warn"}`} role="status">{importMsg.text}</div>}

        <div className="field">
          <label htmlFor="g-title">Titlu</label>
          <input id="g-title" className="input" required maxLength={300} value={form.title} onChange={(e) => set("title", e.target.value)} />
        </div>

        <div className="field">
          <span className="label">Imagine</span>
          <div className="preview-media">
            {hasImage && !previewFailed ? (
              filePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={filePreview} alt="Previzualizare imagine" />
              ) : form.image_path ? (
                <GiftImage imagePath={form.image_path} imageUrl={null} alt="Imagine încărcată" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.image_url!} alt="Imagine produs" referrerPolicy="no-referrer" onError={() => setPreviewFailed(true)} />
              )
            ) : (
              <div className="placeholder" role="img" aria-label="Fără imagine"><Icon name="image" /></div>
            )}
          </div>
          <div className="row">
            <input ref={fileRef} id="g-file" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" /> Încarcă imagine
            </button>
            {hasImage && (
              <button type="button" className="btn btn-ghost" onClick={removeImage}>
                <Icon name="trash" /> Elimină imaginea
              </button>
            )}
          </div>
          {previewFailed && <span className="hint">Imaginea de la magazin nu poate fi afișată. Poți încărca una.</span>}
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="g-price">Preț (opțional)</label>
            <input id="g-price" className="input" inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="g-cur">Monedă</label>
            <select id="g-cur" className="select" value={form.currency} onChange={(e) => set("currency", e.target.value)}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c === "RON" ? "lei (RON)" : c}</option>)}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="g-shop">Magazin</label>
          <input id="g-shop" className="input" maxLength={120} value={form.retailer} onChange={(e) => set("retailer", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="g-variant">Mărime, culoare sau variantă</label>
          <input id="g-variant" className="input" maxLength={200} value={form.variant} onChange={(e) => set("variant", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="g-note">Notă</label>
          <textarea id="g-note" className="textarea" maxLength={500} value={form.note} onChange={(e) => set("note", e.target.value)} />
        </div>
        <ErrorText>{error}</ErrorText>
      </form>
    </div>
    <div className="modal-foot">
      <button type="button" className="btn" onClick={onClose}>Renunță</button>
      <button type="submit" form="gift-form" className="btn btn-primary" disabled={saving || importing}>
        {saving ? <Spinner label="Se salvează" /> : "Salvează"}
      </button>
    </div>
    </>
  );
}
