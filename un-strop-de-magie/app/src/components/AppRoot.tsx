"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isConfigured, supabase } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import type { Family, PendingInvitation, Profile } from "@/lib/types";
import { AcceptInviteStep, AuthScreen, FamilyStep, NameStep } from "./Onboarding";
import { Shell } from "./Shell";
import { Brand, ErrorText, Spinner } from "./ui";

const INVITE_KEY = "invitatie-in-asteptare"; // localStorage: survives the sign-in link opening a new tab; cleared once used
const FAMILY_PREF = "familie-curenta"; // localStorage: harmless UI preference only

type Membership = { family_id: string; role: "organizer" | "member"; families: Family };

function readInviteFromUrl(): string | null {
  const m = window.location.hash.match(/invitatie=([A-Za-z0-9_-]{20,})/);
  if (m) {
    localStorage.setItem(INVITE_KEY, m[1]);
    // Keep the token out of the address bar and history.
    history.replaceState(null, "", window.location.pathname + window.location.search);
    return m[1];
  }
  return localStorage.getItem(INVITE_KEY);
}

function Loading() {
  return (
    <main className="center-page">
      <div className="panel stack-lg"><Brand /><Spinner label="Se încarcă" /></div>
    </main>
  );
}

export function AppRoot() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(() => (isConfigured() ? readInviteFromUrl() : null));
  const [familyChoice, setFamilyChoice] = useState<string | null>(null);


  useEffect(() => {
    if (!isConfigured()) return;
    const onHash = () => {
      const t = readInviteFromUrl();
      if (t) setInviteToken(t);
    };
    window.addEventListener("hashchange", onHash);
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      setSession((prev) => (prev?.user.id === s?.user.id && prev?.access_token === s?.access_token ? prev : s));
    });
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const userId = session?.user.id ?? null;

  const account = useLoad(userId, async () => {
    const sb = supabase();
    const [profile, memberships, pending] = await Promise.all([
      must<Profile | null>(sb.from("profiles").select("id,display_name,version").eq("id", userId!).maybeSingle()),
      must<Membership[]>(sb.from("memberships").select("family_id,role,families(id,name)").eq("user_id", userId!).is("removed_at", null)),
      must<PendingInvitation[]>(sb.rpc("my_invitations")),
    ]);
    const list = memberships.filter((x) => x.families).sort((a, b) => a.families.name.localeCompare(b.families.name, "ro"));
    return { profile, memberships: list, pending };
  });
  const loadAccount = account.reload;
  const profile = account.data?.profile;
  const memberships = account.data?.memberships;
  const pending = account.data?.pending ?? [];
  const error = account.data ? "" : account.error;
  const pref = familyChoice ?? (typeof window !== "undefined" ? localStorage.getItem(FAMILY_PREF) : null);
  const familyId = memberships?.find((x) => x.family_id === pref)?.family_id ?? memberships?.[0]?.family_id ?? null;

  const setFamilyId = (id: string) => {
    localStorage.setItem(FAMILY_PREF, id);
    setFamilyChoice(id);
  };

  const clearInvite = () => {
    localStorage.removeItem(INVITE_KEY);
    setInviteToken(null);
  };

  const joined = async (id: string) => {
    clearInvite();
    setFamilyId(id);
    window.history.replaceState(null, "", "#lista");
    loadAccount();
  };

  if (!isConfigured()) {
    return (
      <main className="center-page">
        <div className="panel stack"><Brand /><div className="notice notice-warn">Aplicația nu este configurată. Completează variabilele din <code>.env.local</code> (vezi README).</div></div>
      </main>
    );
  }
  if (!ready) return <Loading />;
  if (!session) return <AuthScreen inviteToken={inviteToken} />;
  if (error) {
    return (
      <main className="center-page">
        <div className="panel stack"><Brand /><ErrorText>{error}</ErrorText><button className="btn" onClick={loadAccount}>Încearcă din nou</button></div>
      </main>
    );
  }
  if (!account.data) return <Loading />;
  if (!profile) return <NameStep user={session.user} onDone={loadAccount} />;
  if (inviteToken) return <AcceptInviteStep token={inviteToken} user={session.user} onJoined={joined} onSkip={clearInvite} />;
  if (!memberships?.length || !familyId) return <FamilyStep user={session.user} invitations={pending} onJoined={joined} />;

  const current = memberships!.find((m) => m.family_id === familyId)!;
  return (
    <Shell
      key={familyId}
      user={session.user}
      profile={profile}
      family={current.families}
      role={current.role}
      families={memberships.map((m) => m.families)}
      onSwitchFamily={setFamilyId}
      pending={pending}
      onJoined={joined}
      onAccountChanged={loadAccount}
    />
  );
}
