"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { errorText, formatDate, formatPrice } from "@/lib/text";
import type { Exchange, Member } from "@/lib/types";
import { ErrorText, Icon, Modal, Spinner } from "./ui";

function CreateExchange({ open, familyId, members, onClose, onCreated }: { open: boolean; familyId: string; members: Member[]; onClose: () => void; onCreated: () => void }) {
  return (
    <Modal title="Schimb nou" open={open} onClose={onClose} raw>
      {open && <CreateExchangeBody familyId={familyId} members={members} onClose={onClose} onCreated={onCreated} />}
    </Modal>
  );
}

function CreateExchangeBody({ familyId, members, onClose, onCreated }: { familyId: string; members: Member[]; onClose: () => void; onCreated: () => void }) {
  const year = new Date().getFullYear();
  const [name, setName] = useState(`Crăciun ${year}`);
  const [date, setDate] = useState(`${year}-12-24`);
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("RON");
  const [picked, setPicked] = useState<string[]>(() => members.map((m) => m.user_id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !date) {
      setError("Completează numele și data.");
      return;
    }
    if (picked.length < 3) {
      setError(errorText("need_three_participants"));
      return;
    }
    const b = budget.trim() ? Number(budget.replace(",", ".")) : null;
    if (b !== null && (!Number.isFinite(b) || b < 0)) {
      setError("Bugetul trebuie să fie un număr pozitiv.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase().rpc("create_santa_exchange", { p_family_id: familyId, p_name: name.trim(), p_event_date: date, p_budget: b, p_currency: currency, p_participants: picked });
    setBusy(false);
    if (err) setError(errorText(err));
    else onCreated();
  }

  return (
    <>
    <div className="modal-body">
      <form id="santa-form" className="stack" onSubmit={create} noValidate>
        <div className="field">
          <label htmlFor="s-name">Nume</label>
          <input id="s-name" className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="s-date">Data</label>
            <input id="s-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s-budget">Buget (opțional)</label>
            <div className="link-box">
              <input id="s-budget" className="input" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
              <label className="sr-only" htmlFor="s-cur">Monedă</label>
              <select id="s-cur" className="select" style={{ width: 96 }} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="RON">lei</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>
        </div>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 0 }}>
          <legend className="label">Participanți ({picked.length})</legend>
          {members.map((m) => (
            <label key={m.user_id} className="check">
              <input type="checkbox" checked={picked.includes(m.user_id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, m.user_id] : p.filter((x) => x !== m.user_id)))} />
              {m.display_name}{m.is_me ? " (tu)" : ""}
            </label>
          ))}
        </fieldset>
        <ErrorText>{error}</ErrorText>
      </form>
    </div>
    <div className="modal-foot">
      <button className="btn" onClick={onClose}>Renunță</button>
      <button className="btn btn-primary" type="submit" form="santa-form" disabled={busy}>{busy ? <Spinner /> : "Creează"}</button>
    </div>
    </>
  );
}

function Reveal({ exchange, onOpenList, onRevealed }: { exchange: Exchange; onOpenList: (userId: string) => void; onRevealed: () => void }) {
  const [rec, setRec] = useState<{ receiver_id: string; receiver_name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function reveal() {
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase().rpc("my_santa_recipient", { p_exchange_id: exchange.id });
    setBusy(false);
    if (err) setError(errorText(err));
    else {
      setRec((data as { receiver_id: string; receiver_name: string }[])[0] ?? null);
      if (!exchange.i_revealed) onRevealed();
    }
  }

  if (!exchange.i_participate) return <p className="muted small">Nu participi la acest schimb.</p>;
  if (rec)
    return (
      <div className="stack">
        <p>Faci cadou pentru</p>
        <p className="reveal">{rec.receiver_name}</p>
        <div className="row">
          <button className="btn btn-primary" onClick={() => onOpenList(rec.receiver_id)}><Icon name="list" /> Vezi lista de cadouri</button>
          <button className="btn btn-tertiary" onClick={() => setRec(null)}>Ascunde</button>
        </div>
      </div>
    );
  return (
    <div className="stack">
      <button className="btn btn-primary" onClick={reveal} disabled={busy}>
        {busy ? <Spinner /> : <><Icon name="eye" /> {exchange.i_revealed ? "Arată din nou cui faci cadou" : "Descoperă cui faci cadou"}</>}
      </button>
      <span className="small muted">Doar tu vei vedea rezultatul.</span>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function SecretSanta({ familyId, members, isOrganizer, onOpenList, toast }: { familyId: string; members: Member[]; isOrganizer: boolean; onOpenList: (userId: string) => void; toast: (m: string) => void }) {
  const { data: items, error, reload: load } = useLoad(familyId, () => must<Exchange[]>(supabase().rpc("santa_exchanges_for", { p_family_id: familyId })));
  const [creating, setCreating] = useState(false);
  const [confirmDraw, setConfirmDraw] = useState<Exchange | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<Exchange | null>(null);
  const [busy, setBusy] = useState(false);


  async function draw() {
    if (!confirmDraw) return;
    setBusy(true);
    const { error: err } = await supabase().rpc("draw_santa_exchange", { p_exchange_id: confirmDraw.id });
    setBusy(false);
    setConfirmDraw(null);
    toast(err ? errorText(err) : "Tragerea la sorți a fost făcută. Fiecare își poate vedea doar propriul rezultat.");
    load();
  }

  async function cancel() {
    if (!confirmCancel) return;
    setBusy(true);
    const { error: err } = await supabase().rpc("cancel_santa_exchange", { p_exchange_id: confirmCancel.id });
    setBusy(false);
    setConfirmCancel(null);
    toast(err ? errorText(err) : "Schimbul a fost anulat.");
    load();
  }

  return (
    <>
      <div className="page-head">
        <h1>Secret Santa</h1>
        {isOrganizer && (
          <button className="btn btn-primary" onClick={() => setCreating(true)} disabled={members.length < 3}>
            <Icon name="plus" /> Schimb nou
          </button>
        )}
      </div>
      {isOrganizer && members.length < 3 && <div className="notice" style={{ marginBottom: 16 }}>Pentru un schimb sunt necesari cel puțin trei membri în familie.</div>}
      <ErrorText>{error}</ErrorText>
      {!items && !error && <Spinner />}
      {items && items.length === 0 && (
        <div className="empty">
          <Icon name="shuffle" />
          <h2>Niciun schimb Secret Santa</h2>
          <p>{isOrganizer ? "Creează un schimb și alege participanții." : "Organizatorul familiei poate crea un schimb."}</p>
        </div>
      )}
      {items && items.length > 0 && (
        <div className="stack">
          {items.map((x) => (
            <section key={x.id} className="card stack" aria-labelledby={`ex-${x.id}`}>
              <div className="row">
                <h2 id={`ex-${x.id}`} style={{ marginRight: "auto" }}>{x.name}</h2>
                <span className={`badge ${x.status === "drawn" ? "badge-accent" : ""}`}>{x.status === "drawn" ? "Tragere făcută" : "În pregătire"}</span>
              </div>
              <p className="muted small">
                {formatDate(x.event_date)}
                {x.budget !== null ? ` · buget ${formatPrice(x.budget, x.currency)}` : ""} · {x.participant_count} participanți: {x.participant_names.join(", ")}
              </p>
              {x.status === "drawn" ? (
                <Reveal exchange={x} onOpenList={onOpenList} onRevealed={load} />
              ) : isOrganizer ? (
                <div className="row">
                  <button className="btn btn-primary" onClick={() => setConfirmDraw(x)}><Icon name="shuffle" /> Fă tragerea la sorți</button>
                  <button className="btn btn-tertiary" onClick={() => setConfirmCancel(x)}>Anulează schimbul</button>
                </div>
              ) : (
                <p className="small muted">Așteptăm ca organizatorul să facă tragerea la sorți.</p>
              )}
            </section>
          ))}
        </div>
      )}
      <CreateExchange open={creating} familyId={familyId} members={members} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); toast("Schimbul a fost creat."); load(); }} />
      <Modal
        title="Faci tragerea la sorți?"
        open={Boolean(confirmDraw)}
        onClose={() => setConfirmDraw(null)}
        footer={
          <>
            <button className="btn" onClick={() => setConfirmDraw(null)}>Renunță</button>
            <button className="btn btn-primary" onClick={draw} disabled={busy}>{busy ? <Spinner /> : "Fă tragerea"}</button>
          </>
        }
      >
        <p>Tragerea se face o singură dată, pe server. Fiecare participant va vedea doar persoana căreia îi face cadou. Nici tu nu vei vedea rezultatele celorlalți.</p>
      </Modal>
      <Modal
        title="Anulezi schimbul?"
        open={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        footer={
          <>
            <button className="btn" onClick={() => setConfirmCancel(null)}>Nu</button>
            <button className="btn btn-danger" onClick={cancel} disabled={busy}>Da, anulează</button>
          </>
        }
      >
        <p>Schimbul va dispărea din listă.</p>
      </Modal>
    </>
  );
}
