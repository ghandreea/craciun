"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { errorText, formatDate } from "@/lib/text";
import type { Invitation, Member, Removal } from "@/lib/types";
import { ErrorText, Icon, Modal, Spinner } from "./ui";

function invState(i: Invitation): { text: string; live: boolean } {
  if (i.accepted_at) return { text: `Acceptată pe ${formatDate(i.accepted_at)}`, live: false };
  if (i.revoked_at) return { text: "Anulată", live: false };
  if (new Date(i.expires_at) < new Date()) return { text: "Expirată", live: false };
  return { text: `Pregătită · expiră pe ${formatDate(i.expires_at, true)}`, live: true };
}

export function FamilyAccess({ familyId, members, onInvite, onChanged, toast, refreshKey }: { familyId: string; members: Member[]; onInvite: () => void; onChanged: () => void; toast: (m: string) => void; refreshKey: number }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<null | "remove" | "reset">(null);
  const [busy, setBusy] = useState(false);
  const { data, error, reload: load } = useLoad(`${familyId}:${refreshKey}`, async () => {
    const sb = supabase();
    const [invites, removals] = await Promise.all([
      must<Invitation[]>(sb.from("invitations").select("id,email,created_at,expires_at,accepted_at,revoked_at").eq("family_id", familyId).order("created_at", { ascending: false }).limit(50)),
      must<Removal[]>(sb.from("family_removals").select("id,removed_user_ids,created_at,undone_at").eq("family_id", familyId).is("undone_at", null).gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(5)),
    ]);
    return { invites, removals };
  });
  const invites = data?.invites ?? null;
  const removals = data?.removals ?? [];

  async function revoke(id: string) {
    const { error: err } = await supabase().rpc("revoke_invitation", { p_invitation_id: id });
    if (err) toast(errorText(err));
    else toast("Invitația a fost anulată. Linkul nu mai funcționează.");
    load();
  }

  async function run() {
    setBusy(true);
    const sb = supabase();
    const res = confirm === "reset" ? await sb.rpc("reset_family_to_me", { p_family_id: familyId }) : await sb.rpc("remove_family_members", { p_family_id: familyId, p_user_ids: selected });
    setBusy(false);
    setConfirm(null);
    if (res.error) toast(errorText(res.error));
    else {
      setSelected([]);
      toast(confirm === "reset" ? "Familia a fost resetată. Ai rămas doar tu." : "Membrii selectați au fost eliminați.");
    }
    load();
    onChanged();
  }

  async function undo(id: string) {
    const { data, error: err } = await supabase().rpc("undo_family_removal", { p_removal_id: id });
    if (err) toast(errorText(err));
    else toast(data ? `Am readus ${data === 1 ? "un membru" : `${data} membri`}. Linkurile vechi rămân anulate.` : "Nu era nimic de readus; persoanele au revenit deja altfel.");
    load();
    onChanged();
  }

  const others = members.filter((m) => !m.is_me);
  const names = (ids: string[]) => `${ids.length} ${ids.length === 1 ? "persoană" : "persoane"}`;

  return (
    <>
      <div className="page-head">
        <h1>Acces familie</h1>
        <button className="btn desktop-hidden" onClick={onInvite}><Icon name="userPlus" /> Invită un membru</button>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="stack-lg">
        {removals.length > 0 && (
          <div className="notice notice-warn stack">
            {removals.map((r) => (
              <div key={r.id} className="row">
                <span style={{ flex: 1 }}>Ai eliminat {names(r.removed_user_ids)} pe {formatDate(r.created_at, true)}.</span>
                <button className="btn" onClick={() => undo(r.id)}><Icon name="restore" /> Anulează</button>
              </div>
            ))}
            <span className="small">Anularea readuce doar ce nu s-a schimbat între timp. Invitațiile vechi rămân anulate.</span>
          </div>
        )}

        <section className="card stack" aria-labelledby="inv-title">
          <h2 id="inv-title">Invitații</h2>
          {!invites ? (
            <Spinner />
          ) : invites.length === 0 ? (
            <p className="muted">Nu ai creat nicio invitație.</p>
          ) : (
            <ul className="list-plain">
              {invites.map((i) => {
                const st = invState(i);
                return (
                  <li key={i.id}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ overflowWrap: "anywhere" }}>{i.email}</div>
                      <div className="small muted">{st.text}</div>
                    </div>
                    {st.live && <button className="btn btn-danger" onClick={() => revoke(i.id)}>Anulează</button>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="small muted">Linkul se vede o singură dată, la creare. Dacă l-ai pierdut, creează o invitație nouă; cea veche se anulează automat.</p>
        </section>

        <section className="card stack" aria-labelledby="mem-title">
          <h2 id="mem-title">Membri</h2>
          {others.length === 0 ? (
            <p className="muted">Nu există alți membri în familie.</p>
          ) : (
            <>
              <ul className="list-plain">
                {others.map((m) => (
                  <li key={m.user_id}>
                    <label className="check" style={{ flex: 1 }}>
                      <input type="checkbox" checked={selected.includes(m.user_id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, m.user_id] : s.filter((x) => x !== m.user_id)))} />
                      <span>{m.display_name}</span>
                    </label>
                    <span className="small muted">din {formatDate(m.joined_at)}</span>
                  </li>
                ))}
              </ul>
              <div className="row">
                <button className="btn btn-danger" disabled={!selected.length} onClick={() => setConfirm("remove")}>Elimină selectați ({selected.length})</button>
                <button className="btn btn-danger" onClick={() => setConfirm("reset")}>Resetează familia doar la mine</button>
              </div>
            </>
          )}
        </section>
      </div>
      <Modal
        title={confirm === "reset" ? "Resetezi familia?" : "Elimini membrii selectați?"}
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button className="btn" onClick={() => setConfirm(null)}>Renunță</button>
            <button className="btn btn-danger" onClick={run} disabled={busy}>{busy ? <Spinner /> : confirm === "reset" ? "Resetează" : "Elimină"}</button>
          </>
        }
      >
        <p>
          {confirm === "reset"
            ? "Rămâi doar tu în familie, cu profilul și cadourile tale. Ceilalți pierd accesul, iar listele, rezervările și schimburile Secret Santa legate de ei sunt scoase din familie. Toate invitațiile în așteptare se anulează."
            : "Persoanele selectate pierd accesul la familie. Listele, rezervările și schimburile Secret Santa legate de ele sunt scoase din familie, iar invitațiile lor se anulează."}
        </p>
        <p className="small muted">Poți anula acțiunea timp de 7 zile. Alte familii nu sunt afectate.</p>
      </Modal>
    </>
  );
}
