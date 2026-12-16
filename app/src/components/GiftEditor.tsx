"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { errorText, safeHref } from "@/lib/text";
import type { Gift } from "@/lib/types";
import { ErrorText, Icon, Modal, Spinner } from "./ui";
import { GiftImage } from "./GiftCard";

type Form = {
  title: string;
  url: string;
  image_url: string | null;
  image_path: string | null;
  retailer: string;
  // Not editable: taken from the product page when the link is imported.
  price: number | null;
  currency: string | null;
};

const empty: Form = { title: "", url: "", image_url: null, image_path: null, retailer: "", price: null, currency: null };

function fromGift(g: Gift): Form {
  return { title: g.title, url: g.url ?? "", image_url: g.image_url, image_path: g.image_path, retailer: g.retailer ?? "", price: g.price, currency: g.currency };
}

const MAX_UPLOAD = 5 * 1024 * 1024;
const LINK = /^https?:\/\/[^\s]+\.[^\s]+$/i;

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
  const [imageLink, setImageLink] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const set = (k: keyof Form, v: string | null) => setForm((f) => ({ ...f, [k]: v }));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentUrl = useRef(form.url.trim());
  const imported = useRef(gift?.url ?? "");
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function changeUrl(value: string) {
    set("url", value);
    setImportMsg(null);
    const url = value.trim();
    currentUrl.current = url;
    if (timer.current) clearTimeout(timer.current);
    if (LINK.test(url) && url !== imported.current) timer.current = setTimeout(() => void importUrl(url), 600);
  }

  async function importUrl(url: string) {
    imported.current = url;
    setError("");
    setImporting(true);
    let msg: string | null = null;
    try {
      const { data } = await supabase().auth.getSession();
      const res = await fetch("/api/metadata", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ url }),
      });
      const body = await res.json().catch(() => ({}));
      if (currentUrl.current !== url) return;
      if (!res.ok) {
        msg =
          body.error === "shop_blocked"
            ? `${errorText("shop_blocked")} Deschide produsul în magazin, copiază poza sau adresa ei și lipește-o mai jos.`
            : `${errorText(body.error ?? "fetch_failed")} Scrie titlul și, dacă vrei, încarcă o poză.`;
        return;
      }
      setPreviewFailed(false);
      setForm((f) => ({
        ...f,
        title: f.title.trim() ? f.title : body.title ?? f.title,
        image_url: body.image ?? f.image_url,
        image_path: body.image ? null : f.image_path,
        retailer: body.retailer ?? f.retailer,
        price: typeof body.price === "number" ? body.price : null,
        currency: typeof body.price === "number" ? body.currency ?? "RON" : null,
      }));
      if (body.image) setFile(null);
      else msg = "Nu am găsit o poză la acest link. Poți încărca una.";
    } catch {
      if (currentUrl.current === url) msg = `${errorText("fetch_failed")} Scrie titlul și, dacă vrei, încarcă o poză.`;
    } finally {
      if (currentUrl.current === url) {
        setImporting(false);
        if (msg) setImportMsg({ kind: "warn", text: msg });
      }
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

  // A link copied with "Copiază adresa imaginii". Only the browser loads it, never the server.
  function applyImageLink(value: string) {
    setImageLink(value);
    setError("");
    const href = safeHref(value.trim());
    if (!href) return;
    setFile(null);
    setPreviewFailed(false);
    setForm((f) => ({ ...f, image_url: href, image_path: null }));
    setImageLink("");
  }

  // A copied image (not its address) pasted into the field becomes an upload.
  function pasteImage(e: React.ClipboardEvent<HTMLInputElement>) {
    const img = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
    if (!img) return;
    e.preventDefault();
    pickFile(img);
    setPreviewFailed(false);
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
    if (url && !LINK.test(url)) {
      setError(errorText("invalid_url"));
      return;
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
        price: form.price,
        currency: form.price === null ? null : form.currency,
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
          <input id="g-url" className="input" type="url" inputMode="url" autoComplete="off" placeholder="https://…" value={form.url} onChange={(e) => changeUrl(e.target.value)} />
          {importing ? (
            <span className="hint" role="status">Se preia poza produsului…</span>
          ) : (
            !importMsg && <span className="hint">Lipește linkul și preluăm automat poza.</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="g-title">Titlu</label>
          <input id="g-title" className="input" required maxLength={300} value={form.title} onChange={(e) => set("title", e.target.value)} />
        </div>

        {importMsg && <div className="notice notice-warn" role="status">{importMsg.text}</div>}

        {(hasImage || importMsg || gift) && (
          <div className="field">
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
              {(!hasImage || previewFailed) && (
                <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" /> Încarcă o poză
                </button>
              )}
              {hasImage && (
                <button type="button" className="btn btn-tertiary" onClick={removeImage}>
                  <Icon name="trash" /> Elimină poza
                </button>
              )}
            </div>
            {previewFailed && <span className="hint">Poza de la magazin nu poate fi afișată. Poți încărca una.</span>}
            {(!hasImage || previewFailed) && (
              <div className="field">
                <label htmlFor="g-image-link">Sau lipește poza ori adresa ei</label>
                <input
                  id="g-image-link"
                  className="input"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://…"
                  value={imageLink}
                  onChange={(e) => applyImageLink(e.target.value)}
                  onPaste={pasteImage}
                  aria-describedby="g-image-link-hint"
                />
                <span id="g-image-link-hint" className="hint">Pe pagina produsului: clic dreapta sau apasă lung pe poză, apoi „Copiază imaginea” sau „Copiază adresa imaginii”.</span>
              </div>
            )}
          </div>
        )}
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
