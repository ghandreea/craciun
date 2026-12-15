"use client";

import { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { errorText, formatDate } from "@/lib/text";
import { ErrorText, Icon, Modal, Spinner } from "./ui";

export function inviteLink(token: string): string {
  return `${window.location.origin}/#invitatie=${token}`;
}

type Props = { familyId: string; familyName: string; inviterName: string; onClose: () => void; onCreated: () => void };

export function InviteDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    <Modal title="Invită un membru" open={open} onClose={props.onClose} raw>
      {open && <InviteBody {...props} />}
    </Modal>
  );
}

function InviteBody({ familyId, familyName, inviterName, onClose, onCreated }: Props) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ email: string; link: string; expires: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const linkRef = useRef<HTMLInputElement>(null);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const addr = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) {
      setError(errorText("invalid_email"));
      return;
    }
    setBusy(true);
    const { data, error: err } = await supabase().rpc("create_invitation", { p_family_id: familyId, p_email: addr });
    setBusy(false);
    if (err) {
      setError(errorText(err));
      return;
    }
    const row = (data as { token: string; expires_at: string }[])[0];
    setResult({ email: addr, link: inviteLink(row.token), expires: row.expires_at });
    onCreated();
  }

  const message = result ? `${inviterName} te invită în familia „${familyName}” din Un strop de magie. Intră cu adresa ${result.email}: ${result.link}` : "";

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.link);
    } catch {
      linkRef.current?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
  }

  async function share() {
    if (!result) return;
    try {
      await navigator.share({ title: "Invitație Un strop de magie", text: message });
    } catch {
      /* closed by the user */
    }
  }

  return (
    <>
    <div className="modal-body">
      {!result ? (
        <form className="stack" onSubmit={create} noValidate>
          <div className="field">
            <label htmlFor="inv-email">Adresa de e-mail a persoanei</label>
            <input id="inv-email" className="input" type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
            <span className="hint">Doar cine se conectează cu această adresă poate accepta invitația.</span>
          </div>
          <ErrorText>{error}</ErrorText>
          <button className="btn btn-primary" disabled={busy}>{busy ? <Spinner label="Se creează" /> : "Creează invitația"}</button>
        </form>
      ) : (
        <div className="stack">
          <div className="notice notice-ok" role="status">
            <strong>Invitație pregătită</strong> pentru {result.email}. Expiră pe {formatDate(result.expires, true)}.
          </div>
          <p className="small muted">Nu am trimis niciun e-mail. Copiază linkul și trimite-l tu, pe WhatsApp sau din aplicația ta de e-mail.</p>
          <div className="field">
            <label htmlFor="inv-link">Link de invitație</label>
            <div className="link-box">
              <input id="inv-link" ref={linkRef} className="input" readOnly value={result.link} onFocus={(e) => e.target.select()} />
            </div>
          </div>
          <div className="row">
            <button className="btn btn-primary" onClick={copy}>
              <Icon name={copied ? "check" : "copy"} /> {copied ? "Link copiat" : "Copiază linkul"}
            </button>
            {canShare && (
              <button className="btn" onClick={share}><Icon name="share" /> Trimite…</button>
            )}
            <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className="btn" href={`mailto:${encodeURIComponent(result.email)}?subject=${encodeURIComponent("Invitație Un strop de magie")}&body=${encodeURIComponent(message)}`}>
              <Icon name="mail" /> E-mail
            </a>
          </div>
          <span className="sr-only" aria-live="polite">{copied ? "Linkul a fost copiat" : ""}</span>
        </div>
      )}
    </div>
    {result && <div className="modal-foot"><button className="btn" onClick={onClose}>Gata</button></div>}
    </>
  );
}
