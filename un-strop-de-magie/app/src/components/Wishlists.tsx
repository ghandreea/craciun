"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { errorText, formatDate, OCCASIONS } from "@/lib/text";
import type { FamilyGift, Gift, Member, Occasion, Reservation } from "@/lib/types";
import { filterSort, GiftCard, GiftSkeleton, Toolbar, type SortKey } from "./GiftCard";
import { GiftEditor } from "./GiftEditor";
import { ErrorText, Icon, Modal, Spinner } from "./ui";

// ---------------------------------------------------------------------------
// Lista mea
// ---------------------------------------------------------------------------

export function MyList({ familyId, userId, onChanged, toast }: { familyId: string; userId: string; onChanged: () => void; toast: (m: string) => void }) {
  const { data: gifts, error, reload: load } = useLoad(`${familyId}:${userId}`, () =>
    must<Gift[]>(supabase().from("gifts").select("*").eq("family_id", familyId).eq("owner_id", userId).is("removal_id", null)),
  );
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("new");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Gift | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function setArchived(g: Gift, archived: boolean) {
    setBusy(g.id);
    const { data, error: err } = await supabase().from("gifts").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", g.id).eq("version", g.version).select();
    setBusy(null);
    if (err) toast(errorText(err));
    else if (!data.length) toast(errorText("stale"));
    else toast(archived ? "Cadoul a fost arhivat." : "Cadoul a fost restaurat.");
    load();
    onChanged();
  }

  const active = gifts?.filter((g) => !g.archived_at) ?? [];
  const archived = gifts?.filter((g) => g.archived_at) ?? [];
  const shown = filterSort(showArchived ? archived : active, q, sort);

  return (
    <>
      <div className="page-head">
        <h1>{showArchived ? "Cadouri arhivate" : "Lista mea"}</h1>
      </div>
      {!showArchived && active.length > 0 && (
        <button type="button" className="fab" onClick={() => { setEditing(null); setEditorOpen(true); }}>
          <span className="fab-text">Adaugă un cadou în listă</span>
          <Icon name="gift" />
        </button>
      )}
      {gifts && gifts.length > 0 && (
        <Toolbar q={q} setQ={setQ} sort={sort} setSort={setSort}>
          {(archived.length > 0 || showArchived) && (
            <button className="btn" onClick={() => setShowArchived((v) => !v)} aria-pressed={showArchived}>
              <Icon name="archive" /> {showArchived ? "Înapoi la listă" : `Arhivate (${archived.length})`}
            </button>
          )}
        </Toolbar>
      )}
      <ErrorText>{error}</ErrorText>
      {!gifts && !error && <GiftSkeleton />}
      {gifts && active.length === 0 && !showArchived && (
        <div className="empty">
          <Icon name="gift" />
          <h2>Lista ta este goală</h2>
          <p>Lipește linkul unui produs și îl adăugăm pentru tine.</p>
          <button className="btn btn-primary" onClick={() => { setEditing(null); setEditorOpen(true); }}><Icon name="plus" /> Adaugă cadou</button>
        </div>
      )}
      {gifts && shown.length === 0 && (active.length > 0 || showArchived) && <p className="muted">Niciun cadou nu se potrivește căutării.</p>}
      {shown.length > 0 && (
        <ul className="gift-list">
          {shown.map((g) => (
            <GiftCard
              key={g.id}
              gift={g}
              actions={
                showArchived ? (
                  <button className="btn" onClick={() => setArchived(g, false)} disabled={busy === g.id}><Icon name="restore" /> Restaurează</button>
                ) : (
                  <>
                    <button className="btn" onClick={() => { setEditing(g); setEditorOpen(true); }}><Icon name="edit" /> Editează</button>
                    <button className="btn btn-tertiary" onClick={() => setArchived(g, true)} disabled={busy === g.id}><Icon name="archive" /> Arhivează</button>
                  </>
                )
              }
            />
          ))}
        </ul>
      )}
      <GiftEditor
        open={editorOpen}
        familyId={familyId}
        userId={userId}
        gift={editing}
        onClose={() => setEditorOpen(false)}
        onSaved={(m) => { setEditorOpen(false); toast(m); load(); onChanged(); }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Familia: one member or everyone else
// ---------------------------------------------------------------------------

function ReserveDialog({ gift, onClose, onDone }: { gift: FamilyGift | null; onClose: () => void; onDone: (msg: string) => void }) {
  return (
    <Modal title="Rezervă cadoul" open={Boolean(gift)} onClose={onClose} raw>
      {gift && <ReserveBody key={gift.id} gift={gift} onClose={onClose} onDone={onDone} />}
    </Modal>
  );
}

function ReserveBody({ gift, onClose, onDone }: { gift: FamilyGift; onClose: () => void; onDone: (msg: string) => void }) {
  const [occasion, setOccasion] = useState<Occasion>("craciun");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function reserve() {
    if (occasion === "alta" && !label.trim()) {
      setError("Scrie numele ocaziei.");
      return;
    }
    setBusy(true);
    setError("");
    const { error: err } = await supabase().rpc("reserve_gift", { p_gift_id: gift.id, p_occasion: occasion, p_occasion_label: occasion === "alta" ? label.trim() : null });
    setBusy(false);
    if (err) setError(errorText(err));
    else onDone("Cadoul este rezervat pentru tine. Îl găsești în Rezervări.");
  }

  return (
    <>
    <div className="modal-body">
      <p><strong>{gift.title}</strong> pentru {gift.owner_name}</p>
      <p className="small muted">{gift.owner_name} nu va vedea că este rezervat. Ceilalți vor vedea doar că nu mai este disponibil.</p>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">Ocazia</legend>
        {(["craciun", "zi_de_nastere", "alta"] as Occasion[]).map((o) => (
          <label key={o} className="check">
            <input type="radio" name="occasion" value={o} checked={occasion === o} onChange={() => setOccasion(o)} /> {OCCASIONS[o]}
          </label>
        ))}
      </fieldset>
      {occasion === "alta" && (
        <div className="field">
          <label htmlFor="occ-label">Numele ocaziei</label>
          <input id="occ-label" className="input" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
    <div className="modal-foot">
      <button className="btn" onClick={onClose}>Renunță</button>
      <button className="btn btn-primary" onClick={reserve} disabled={busy}>{busy ? <Spinner label="Se rezervă" /> : "Rezervă"}</button>
    </div>
    </>
  );
}

export function FamilyGifts({ familyId, members, selected, toast, onReserved }: { familyId: string; members: Member[]; selected: string; toast: (m: string) => void; onReserved: () => void }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("new");
  const [reserving, setReserving] = useState<FamilyGift | null>(null);
  const others = members.filter((m) => !m.is_me);
  const targets = selected === "all" ? others : others.filter((m) => m.user_id === selected);
  const ids = targets.map((t) => t.user_id);
  const { data: gifts, error, reload: load } = useLoad(`${familyId}:${ids.join(",")}`, async () =>
    (await Promise.all(ids.map((id) => must<FamilyGift[]>(supabase().rpc("member_gifts", { p_family_id: familyId, p_owner_id: id }))))).flat(),
  );

  const person = selected === "all" ? null : others.find((m) => m.user_id === selected);
  const shown = filterSort(gifts ?? [], q, sort);

  const status = (g: FamilyGift) => {
    switch (g.availability) {
      case "reserved": return <span className="badge"><Icon name="lock" /> Rezervat deja</span>;
      case "reserved_by_me": return <span className="badge badge-accent"><Icon name="check" /> Rezervat de tine</span>;
      case "purchased_by_me": return <span className="badge badge-accent"><Icon name="check" /> Cumpărat de tine</span>;
      default: return <button className="btn btn-primary" onClick={() => setReserving(g)}><Icon name="bookmark" /> Rezervă</button>;
    }
  };

  const label = (g: FamilyGift) =>
    g.availability === "reserved" ? "Rezervat" : g.availability === "reserved_by_me" ? "Rezervat de tine" : g.availability === "purchased_by_me" ? "Cumpărat de tine" : undefined;

  return (
    <>
      <div className="page-head">
        <h1>{person ? person.display_name : "Toată familia"}</h1>
        <span className="muted small">{person ? "Lista de cadouri" : "Cadourile celorlalți membri"}</span>
      </div>
      {others.length === 0 ? (
        <div className="empty">
          <Icon name="users" />
          <h2>Încă nu există alți membri în familie</h2>
          <p>Membrii apar aici după ce acceptă invitația.</p>
        </div>
      ) : (
        <>
          {gifts && gifts.length > 0 && <Toolbar q={q} setQ={setQ} sort={sort} setSort={setSort} />}
          <ErrorText>{error}</ErrorText>
          {!gifts && !error && <GiftSkeleton />}
          {gifts && gifts.length === 0 && (
            <div className="empty">
              <Icon name="gift" />
              <h2>{person ? `${person.display_name} nu a adăugat încă niciun cadou` : "Niciun cadou adăugat încă"}</h2>
            </div>
          )}
          {gifts && gifts.length > 0 && shown.length === 0 && <p className="muted">Niciun cadou nu se potrivește căutării.</p>}
          {shown.length > 0 && (
            <ul className="gift-list">
              {shown.map((g) => <GiftCard key={g.id} gift={g} owner={person ? undefined : g.owner_name} label={label(g)} status={status(g)} />)}
            </ul>
          )}
        </>
      )}
      <ReserveDialog gift={reserving} onClose={() => setReserving(null)} onDone={(m) => { setReserving(null); toast(m); load(); onReserved(); }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Rezervări
// ---------------------------------------------------------------------------

export function Reservations({ familyId, toast }: { familyId: string; toast: (m: string) => void }) {
  const { data: items, error, reload: load } = useLoad(familyId, () => must<Reservation[]>(supabase().rpc("my_reservations", { p_family_id: familyId })));
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<Reservation | null>(null);

  async function setStatus(r: Reservation, status: "reserved" | "purchased" | "cancelled") {
    setBusy(r.reservation_id);
    const { error: err } = await supabase().rpc("set_reservation_status", { p_reservation_id: r.reservation_id, p_status: status });
    setBusy(null);
    setConfirmCancel(null);
    if (err) toast(errorText(err));
    else toast(status === "cancelled" ? "Rezervarea a fost anulată." : status === "purchased" ? "Marcat ca cumpărat." : "Marcat ca necumpărat.");
    load();
  }

  return (
    <>
      <div className="page-head"><h1>Rezervări</h1></div>
      <p className="muted small" style={{ marginTop: -12, marginBottom: 16 }}>Doar tu vezi această listă.</p>
      <ErrorText>{error}</ErrorText>
      {!items && !error && <GiftSkeleton />}
      {items && items.length === 0 && (
        <div className="empty">
          <Icon name="bookmark" />
          <h2>Nu ai rezervat încă niciun cadou</h2>
          <p>Deschide lista unui membru din familie și alege un cadou.</p>
          <a className="btn" href="#familia">Mergi la Familia</a>
        </div>
      )}
      {items && items.length > 0 && (
        <ul className="gift-list">
          {items.map((r) => (
            <GiftCard
              key={r.reservation_id}
              gift={{ ...r, id: r.gift_id }}
              owner={`Pentru ${r.owner_name}`}
              label={r.status === "purchased" ? "Cumpărat" : "Rezervat"}
              status={
                <span className={`badge ${r.status === "purchased" ? "badge-accent" : ""}`}>
                  {r.status === "purchased" ? "Cumpărat" : "Rezervat"} · {r.occasion === "alta" ? r.occasion_label : OCCASIONS[r.occasion]}
                </span>
              }
              actions={
                <>
                  {r.status === "reserved" ? (
                    <button className="btn btn-primary" disabled={busy === r.reservation_id} onClick={() => setStatus(r, "purchased")}><Icon name="check" /> Marchează cumpărat</button>
                  ) : (
                    <button className="btn" disabled={busy === r.reservation_id} onClick={() => setStatus(r, "reserved")}>Încă nu l-am cumpărat</button>
                  )}
                  <button className="btn btn-tertiary" disabled={busy === r.reservation_id} onClick={() => setConfirmCancel(r)}>Anulează rezervarea</button>
                  {r.gift_archived && <span className="small muted">Cadoul a fost arhivat de {r.owner_name}.</span>}
                  <span className="small muted">Rezervat pe {formatDate(r.reserved_at)}</span>
                </>
              }
            />
          ))}
        </ul>
      )}
      <Modal
        title="Anulezi rezervarea?"
        open={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        footer={
          <>
            <button className="btn" onClick={() => setConfirmCancel(null)}>Nu</button>
            <button className="btn btn-danger" onClick={() => confirmCancel && setStatus(confirmCancel, "cancelled")}>Da, anulează</button>
          </>
        }
      >
        <p>Cadoul va redeveni disponibil pentru ceilalți membri.</p>
      </Modal>
    </>
  );
}
