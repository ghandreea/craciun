"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import type { Family, Member, PendingInvitation, Profile, Section } from "@/lib/types";
import { FamilyAccess } from "./FamilyAccess";
import { InviteDialog } from "./Invite";
import { PendingInvitations } from "./Onboarding";
import { SecretSanta } from "./SecretSanta";
import { Brand, Icon, initials, type IconName } from "./ui";
import { FamilyGifts, MyList, Reservations } from "./Wishlists";

const NAV: { id: Section; label: string; icon: IconName }[] = [
  { id: "lista", label: "Lista mea", icon: "gift" },
  { id: "familia", label: "Familia", icon: "users" },
  { id: "rezervari", label: "Rezervări", icon: "bookmark" },
  { id: "secret-santa", label: "Secret Santa", icon: "shuffle" },
];

function parseHash(): { section: Section; member: string } {
  const h = window.location.hash.replace(/^#/, "");
  const [s, m] = h.split("/");
  const section = (["lista", "familia", "rezervari", "secret-santa", "acces"] as Section[]).includes(s as Section) ? (s as Section) : "lista";
  return { section, member: m || "all" };
}

export function Shell(props: {
  user: User;
  profile: Profile;
  family: Family;
  role: "organizer" | "member";
  families: Family[];
  onSwitchFamily: (id: string) => void;
  pending: PendingInvitation[];
  onJoined: (familyId: string) => void;
  onAccountChanged: () => void;
}) {
  const { user, profile, family, role, families, onSwitchFamily, pending, onJoined, onAccountChanged } = props;
  const [route, setRoute] = useState(parseHash);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [accessKey, setAccessKey] = useState(0);
  const isOrganizer = role === "organizer";

  useEffect(() => {
    const sync = () => setRoute(parseHash());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const { data: memberData, reload: loadMembers } = useLoad(family.id, async () => {
    const res = await supabase().rpc("family_members", { p_family_id: family.id });
    if (res.error?.message === "forbidden") onAccountChanged(); // removed from this family meanwhile
    return must<Member[]>(res);
  });
  const members = memberData ?? [];

  // New members appear without a reload: refresh on focus and every 20 seconds.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && loadMembers(), 20_000);
    const onFocus = () => loadMembers();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload is a stable state setter wrapper
  }, [family.id]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const go = (section: Section, member?: string) => {
    window.history.pushState(null, "", `#${member && member !== "all" ? `${section}/${member}` : section}`);
    setRoute(parseHash());
    window.scrollTo({ top: 0 });
  };
  const section = route.section === "acces" && !isOrganizer ? "lista" : route.section;
  const others = members.filter((m) => !m.is_me);
  const me = members.find((m) => m.is_me);
  const selectedMember = others.some((m) => m.user_id === route.member) ? route.member : "all";

  const inviteButton = isOrganizer && (
    <button className="btn btn-primary btn-block" onClick={() => setInviteOpen(true)}>
      <Icon name="userPlus" /> Invită un membru
    </button>
  );

  const memberButton = (m: Member) => {
    const active = m.is_me ? section === "lista" : section === "familia" && selectedMember === m.user_id;
    return (
      <li key={m.user_id}>
        <button className="member-btn" aria-current={active ? "true" : undefined} onClick={() => (m.is_me ? go("lista") : go("familia", m.user_id))}>
          <span className="avatar" aria-hidden="true">{initials(m.display_name)}</span>
          <span className="member-name">
            {m.display_name}
            {m.is_me && <span className="tag-you">Tu</span>}
          </span>
          <span className="count" aria-label={`${m.gift_count} cadouri`}>{m.gift_count}</span>
        </button>
      </li>
    );
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Brand />
          <nav className="topnav" aria-label="Secțiuni">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} aria-current={section === n.id ? "page" : undefined}>{n.label}</a>
            ))}
          </nav>
          <span className="spacer" />
          {families.length > 1 && (
            <>
              <label className="sr-only" htmlFor="family-switch">Familia activă</label>
              <select id="family-switch" className="select family-switch" value={family.id} onChange={(e) => onSwitchFamily(e.target.value)}>
                {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </>
          )}
          <button className="btn btn-tertiary" onClick={() => supabase().auth.signOut()} aria-label="Deconectează-te" title={`Deconectează-te (${user.email})`}>
            <Icon name="logout" />
          </button>
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar" aria-label="Familia">
          {inviteButton}
          <div className="family-name">{family.name}</div>
          <ul className="member-list">
            {others.length > 0 && (
              <li>
                <button className="member-btn" aria-current={section === "familia" && selectedMember === "all" ? "true" : undefined} onClick={() => go("familia")}>
                  <span className="avatar" aria-hidden="true"><Icon name="users" /></span>
                  <span className="member-name">Toată familia</span>
                  <span className="count">{others.reduce((s, m) => s + Number(m.gift_count), 0)}</span>
                </button>
              </li>
            )}
            {me && memberButton(me)}
            {others.map(memberButton)}
          </ul>
          {isOrganizer && (
            <a className="sidebar-link" href="#acces" aria-current={section === "acces" ? "page" : undefined}>
              <Icon name="shield" /> Acces familie
            </a>
          )}
        </aside>

        <main className="main" id="continut">
          {pending.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <PendingInvitations invitations={pending} onJoined={onJoined} />
            </div>
          )}

          {section === "familia" && (
            <div className="mobile-only stack" style={{ marginBottom: 16 }}>
              {inviteButton}
              <div className="field">
                <label htmlFor="member-select">Membru</label>
                <select id="member-select" className="select" value={selectedMember} onChange={(e) => go("familia", e.target.value)}>
                  <option value="all">Toată familia ({others.length})</option>
                  {others.map((m) => (
                    <option key={m.user_id} value={m.user_id}>{m.display_name} · {m.gift_count} {Number(m.gift_count) === 1 ? "cadou" : "cadouri"}</option>
                  ))}
                </select>
              </div>
              {isOrganizer && <a className="btn btn-block" href="#acces"><Icon name="shield" /> Acces familie</a>}
            </div>
          )}

          {section === "lista" && <MyList familyId={family.id} userId={user.id} onChanged={loadMembers} toast={setToastMsg} />}
          {section === "familia" && <FamilyGifts familyId={family.id} members={members} selected={selectedMember} toast={setToastMsg} onReserved={() => undefined} />}
          {section === "rezervari" && <Reservations familyId={family.id} toast={setToastMsg} />}
          {section === "secret-santa" && <SecretSanta familyId={family.id} members={members} isOrganizer={isOrganizer} onOpenList={(id) => go("familia", id)} toast={setToastMsg} />}
          {section === "acces" && isOrganizer && (
            <FamilyAccess familyId={family.id} members={members} onInvite={() => setInviteOpen(true)} onChanged={loadMembers} toast={setToastMsg} refreshKey={accessKey} />
          )}
        </main>
      </div>

      <nav className="bottomnav" aria-label="Secțiuni">
        {NAV.map((n) => (
          <a key={n.id} href={`#${n.id}`} aria-current={section === n.id || (n.id === "familia" && section === "acces") ? "page" : undefined}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
          </a>
        ))}
      </nav>

      {isOrganizer && (
        <InviteDialog
          open={inviteOpen}
          familyId={family.id}
          familyName={family.name}
          inviterName={profile.display_name}
          onClose={() => setInviteOpen(false)}
          onCreated={() => setAccessKey((k) => k + 1)}
        />
      )}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
