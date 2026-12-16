"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { errorText, formatDate } from "@/lib/text";
import type { PendingInvitation } from "@/lib/types";
import { LegalLinks } from "./LegalPage";
import { Brand, ErrorText, Icon, Spinner } from "./ui";

export type InvitePreview = { family_name: string | null; invited_by: string | null; email_hint: string | null; state: "pending" | "invalid" | "revoked" | "accepted" | "expired" };

const STATE_TEXT: Record<string, string> = {
  invalid: "Linkul de invitație nu este valid.",
  revoked: "Invitația a fost anulată de organizator.",
  accepted: "Invitația a fost deja folosită.",
  expired: "Invitația a expirat. Cere organizatorului un link nou.",
};

export function usePreview(token: string | null) {
  const [state, setState] = useState<{ token: string; preview: InvitePreview } | null>(null);
  useEffect(() => {
    if (!token) return;
    supabase()
      .rpc("invitation_preview", { p_token: token })
      .then(({ data }) => setState({ token, preview: (data?.[0] as InvitePreview) ?? { family_name: null, invited_by: null, email_hint: null, state: "invalid" } }));
  }, [token]);
  return token && state?.token === token ? state.preview : null;
}

function InviteBanner({ preview }: { preview: InvitePreview | null }) {
  if (!preview) return null;
  if (preview.state !== "pending") return <div className="notice notice-warn">{STATE_TEXT[preview.state]}</div>;
  return (
    <div className="notice notice-ok">
      {preview.invited_by ? `${preview.invited_by} te-a invitat` : "Ai primit o invitație"} în familia <strong>{preview.family_name}</strong>. Conectează-te cu adresa {preview.email_hint}.
    </div>
  );
}

export function AuthScreen({ inviteToken }: { inviteToken: string | null }) {
  const preview = usePreview(inviteToken);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const google = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "true";

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const addr = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) {
      setError(errorText("invalid_email"));
      return;
    }
    setBusy(true);
    const { error: err } = await supabase().auth.signInWithOtp({ email: addr, options: { shouldCreateUser: true, emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (err) {
      setError(err.status === 429 ? "Ai cerut prea multe coduri. Așteaptă câteva minute și încearcă din nou." : "Nu am putut trimite codul. Încearcă din nou.");
      return;
    }
    setEmail(addr);
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error: err } = await supabase().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    setBusy(false);
    if (err) setError("Codul nu este corect sau a expirat.");
  }

  async function withGoogle() {
    setError("");
    const { error: err } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (err) setError("Conectarea cu Google nu a reușit.");
  }

  return (
    <main className="center-page">
      <div className="panel stack-lg">
        <Brand />
        <InviteBanner preview={preview} />
        {step === "email" ? (
          <form className="stack" onSubmit={sendCode} noValidate>
            <h1>Conectează-te</h1>
            <p className="muted">Primești un e-mail de conectare. Dacă nu ai cont, îl creăm acum.</p>
            <div className="field">
              <label htmlFor="email">Adresa de e-mail</label>
              <input id="email" className="input" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <ErrorText>{error}</ErrorText>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? <Spinner label="Se trimite" /> : "Trimite e-mailul"}</button>
            {google && (
              <>
                <div className="divider">sau</div>
                <button type="button" className="btn btn-block" onClick={withGoogle}>Continuă cu Google</button>
              </>
            )}
          </form>
        ) : (
          <form className="stack" onSubmit={verify} noValidate>
            <h1>Verifică e-mailul</h1>
            <p className="muted">Am trimis un e-mail la <strong>{email}</strong>. Deschide linkul din el sau, dacă e-mailul conține un cod, introdu-l mai jos. Verifică și dosarul Spam.</p>
            <div className="field">
              <label htmlFor="code">Cod de verificare</label>
              <input id="code" className="input code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required />
            </div>
            <ErrorText>{error}</ErrorText>
            <button className="btn btn-primary btn-block" disabled={busy || code.length < 6}>{busy ? <Spinner label="Se verifică" /> : "Conectează-te"}</button>
            <button type="button" className="btn btn-tertiary btn-block" onClick={() => { setStep("email"); setCode(""); setError(""); }}>Folosește altă adresă</button>
          </form>
        )}
        <LegalLinks />
      </div>
    </main>
  );
}

export function NameStep({ user, onDone }: { user: User; onDone: () => void }) {
  const suggested = (user.user_metadata?.full_name as string | undefined) ?? "";
  const [name, setName] = useState(suggested);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    const { error: err } = await supabase().rpc("save_profile", { p_display_name: name.trim() });
    setBusy(false);
    if (err) setError(errorText(err));
    else onDone();
  }

  return (
    <main className="center-page">
      <div className="panel stack-lg">
        <Brand />
        {!confirming ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 1 || name.trim().length > 60) setError(errorText("invalid_name"));
              else { setError(""); setConfirming(true); }
            }}
            noValidate
          >
            <h1>Cum te numești?</h1>
            <p className="muted">Așa te vor vedea membrii familiei.</p>
            <div className="field">
              <label htmlFor="name">Numele afișat</label>
              <input id="name" className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <ErrorText>{error}</ErrorText>
            <button className="btn btn-primary btn-block">Continuă</button>
          </form>
        ) : (
          <div className="stack">
            <h1>Confirmă numele</h1>
            <p>Vei apărea în familie ca <strong>„{name.trim()}”</strong>.</p>
            <ErrorText>{error}</ErrorText>
            <button className="btn btn-primary btn-block" onClick={confirm} disabled={busy}>{busy ? <Spinner label="Se salvează" /> : "Da, confirm"}</button>
            <button className="btn btn-block" onClick={() => setConfirming(false)}>Modifică</button>
          </div>
        )}
        <p className="small muted">Conectat ca {user.email}</p>
      </div>
    </main>
  );
}

export function AcceptInviteStep({ token, user, onJoined, onSkip }: { token: string; user: User; onJoined: (familyId: string) => void; onSkip: () => void }) {
  const preview = usePreview(token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase().rpc("accept_invitation", { p_token: token });
    setBusy(false);
    if (err) setError(errorText(err));
    else onJoined(data as string);
  }

  return (
    <main className="center-page">
      <div className="panel stack-lg">
        <Brand />
        <h1>Invitație în familie</h1>
        {!preview ? (
          <Spinner label="Se verifică invitația" />
        ) : preview.state === "pending" ? (
          <p>
            {preview.invited_by ? `${preview.invited_by} te-a invitat` : "Ai primit o invitație"} în familia <strong>{preview.family_name}</strong>.
          </p>
        ) : (
          <div className="notice notice-warn">{STATE_TEXT[preview.state]}</div>
        )}
        <ErrorText>{error}</ErrorText>
        {preview?.state === "pending" && (
          <button className="btn btn-primary btn-block" onClick={accept} disabled={busy}>{busy ? <Spinner label="Se acceptă" /> : "Acceptă invitația"}</button>
        )}
        <button className="btn btn-block" onClick={onSkip}>Continuă fără această invitație</button>
        {error && (
          <button className="btn btn-tertiary btn-block" onClick={() => supabase().auth.signOut()}>
            <Icon name="logout" /> Conectează-te cu altă adresă
          </button>
        )}
        <p className="small muted">Conectat ca {user.email}</p>
      </div>
    </main>
  );
}

export function PendingInvitations({ invitations, onJoined }: { invitations: PendingInvitation[]; onJoined: (familyId: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  if (!invitations.length) return null;
  async function accept(id: string) {
    setBusy(id);
    setError("");
    const { data, error: err } = await supabase().rpc("accept_invitation_by_id", { p_invitation_id: id });
    setBusy(null);
    if (err) setError(errorText(err));
    else onJoined(data as string);
  }
  return (
    <section className="stack" aria-labelledby="pending-title">
      <h2 id="pending-title">Invitații primite</h2>
      <ul className="list-plain">
        {invitations.map((i) => (
          <li key={i.invitation_id}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{i.family_name}</strong>
              <div className="small muted">
                {i.invited_by ? `De la ${i.invited_by} · ` : ""}expiră pe {formatDate(i.expires_at, true)}
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => accept(i.invitation_id)} disabled={busy !== null}>
              {busy === i.invitation_id ? <Spinner /> : "Acceptă"}
            </button>
          </li>
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

export function FamilyStep({ user, invitations, onJoined }: { user: User; invitations: PendingInvitation[]; onJoined: (familyId: string) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Scrie un nume pentru familie.");
      return;
    }
    setBusy(true);
    const { data, error: err } = await supabase().rpc("create_family", { p_name: name.trim() });
    setBusy(false);
    if (err) setError(errorText(err));
    else onJoined(data as string);
  }

  return (
    <main className="center-page">
      <div className="panel stack-lg">
        <Brand />
        <PendingInvitations invitations={invitations} onJoined={onJoined} />
        <form className="stack" onSubmit={create} noValidate>
          <h1>{invitations.length ? "Sau creează o familie" : "Creează familia ta"}</h1>
          <p className="muted">Vei fi organizatorul și singurul membru până când inviți pe cineva.</p>
          <div className="field">
            <label htmlFor="fam">Numele familiei</label>
            <input id="fam" className="input" maxLength={80} placeholder="de exemplu, Familia Popescu" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <ErrorText>{error}</ErrorText>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? <Spinner label="Se creează" /> : "Creează familia"}</button>
        </form>
        <p className="small muted">
          Ai primit un link de invitație? Deschide-l pe acest dispozitiv. Conectat ca {user.email}.{" "}
        </p>
        <button className="btn btn-tertiary" onClick={() => supabase().auth.signOut()}><Icon name="logout" /> Deconectează-te</button>
      </div>
    </main>
  );
}
