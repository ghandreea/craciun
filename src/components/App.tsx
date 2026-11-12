"use client";

import { useRef, useState } from "react";
import { AuthScreen } from "./AuthScreen";
import { Compose } from "./Compose";
import { Family } from "./Family";
import { MyGifts } from "./MyGifts";
import { SecretSanta } from "./SecretSanta";
import { Brand, Icon, P, TextButton } from "./ui";
import type { Act, Tab } from "./types";
import {
  clearDb,
  emptyDb,
  ensureLetter,
  getFamily,
  getUser,
  letterOf,
  loadDb,
  memberOf,
  myGiftList,
  saveDb,
  type DB,
} from "@/lib/store";

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "compose", label: "Scrisoarea mea", icon: P.pen },
  { id: "family", label: "Scrisorile familiei", icon: P.mail },
  { id: "santa", label: "Secret Santa", icon: P.gift },
  { id: "gifts", label: "Cadourile mele", icon: P.bag },
];

/** Client-only (rendered with ssr:false), so reading localStorage on first render is safe. */
export default function App() {
  const [db, setDb] = useState<DB>(loadDb);
  const dbRef = useRef(db);
  const [tab, setTab] = useState<Tab>("family");
  const [readId, setReadId] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [auth, setAuth] = useState<{ key: number; intent: "signup" | "login" }>({ key: 0, intent: "signup" });

  const update = (fn: (d: DB) => void) => {
    const next = structuredClone(dbRef.current);
    fn(next);
    dbRef.current = next;
    saveDb(next);
    setDb(next);
    return next;
  };
  const act: Act = (fn) => update((d) => fn(getFamily(d)!, d, (id) => ensureLetter(getFamily(d)!, id)));

  const nav = (t: Tab, id: string | null = null) => {
    setTab(t);
    setReadId(id);
    setNotice(false);
  };

  const enter = (d: DB) => {
    const f = getFamily(d)!;
    const l = letterOf(f, getUser(d)!.id);
    nav(l.pub || l.wishes.length ? "family" : "compose");
    setInvOpen(false);
  };

  const logout = () => {
    update((d) => (d.session = null));
    setAuth((a) => ({ key: a.key + 1, intent: "login" }));
  };

  const wipe = () => {
    clearDb();
    const fresh = emptyDb();
    dbRef.current = fresh;
    setDb(fresh);
    setConfirmWipe(false);
    setAuth((a) => ({ key: a.key + 1, intent: "signup" }));
  };

  const user = getUser(db);
  const f = getFamily(db);

  return (
    <div className="flex min-h-screen flex-col bg-bg font-sans text-sm leading-relaxed [overflow-wrap:anywhere] text-ink">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 text-[11px] tracking-[1px] text-muted sm:px-[26px]">
        <span>DATE SALVATE ÎN ACEST BROWSER · FĂRĂ EMAILURI TRIMISE</span>
        {f && (
          <button
            type="button"
            className="min-h-7 cursor-pointer py-1 text-xs tracking-normal text-red underline underline-offset-4"
            onClick={logout}
          >
            Ieși din cont
          </button>
        )}
      </div>

      {!f || !user ? (
        <AuthScreen key={auth.key} db={db} update={update} onEnter={enter} initialIntent={auth.intent} />
      ) : (
        renderApp()
      )}
    </div>
  );

  function renderApp() {
    const me = user!.id;
    const fam = f!;
    const mem = memberOf(fam, me)!;
    const giftCount = myGiftList(fam, me).length;
    return (
      <>
        <header className="flex items-center justify-between gap-4 px-4 pt-[18px] pb-3.5 sm:px-5 sm:pt-[21px] sm:pb-[17px] md:px-7">
          <Brand />
          <div className="flex items-center gap-[9px] text-[13px]">
            <span className="grid size-[33px] place-items-center rounded-full bg-softred font-semibold text-red">
              {(mem.name || "?").charAt(0)}
            </span>
            <span className="hidden sm:inline">{mem.name}</span>
          </div>
        </header>
        <nav
          className="mx-3 grid grid-cols-4 gap-0 border-b border-line sm:mx-5 sm:gap-2 md:mx-7 md:gap-3.5"
          aria-label="Navigare principală"
        >
          {tabs.map((t) => {
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => nav(t.id)}
                className={`flex min-h-[66px] cursor-pointer flex-col items-center justify-center gap-[5px] border-b-2 px-0.5 py-2.5 text-[10.5px] leading-[1.35] min-[421px]:text-[11px] sm:min-h-[49px] sm:flex-row sm:gap-[7px] sm:px-[3px] sm:py-[13px] sm:text-xs md:text-[13px] ${
                  on ? "border-red font-semibold text-red" : "border-transparent text-muted"
                }`}
              >
                <Icon d={t.icon} />
                <span className="text-center">
                  {t.label}
                  {t.id === "gifts" && giftCount > 0 && (
                    <>
                      {" "}
                      <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-xl bg-soft px-[5px] text-[11px] font-normal text-green">
                        {giftCount}
                      </span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
        <main className="flex-1 px-4 py-[22px] sm:px-5 sm:py-6 md:p-7">
          {tab === "compose" && <Compose f={fam} me={me} act={act} notice={notice} setNotice={setNotice} />}
          {tab === "family" && (
            <Family f={fam} me={me} act={act} nav={nav} readId={readId} invOpen={invOpen} setInvOpen={setInvOpen} />
          )}
          {tab === "santa" && (
            <SecretSanta
              f={fam}
              me={me}
              act={act}
              nav={nav}
              openInvite={() => {
                nav("family");
                setInvOpen(true);
              }}
            />
          )}
          {tab === "gifts" && <MyGifts f={fam} me={me} act={act} nav={nav} />}
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 text-xs text-muted md:px-7">
          <span>{fam.name} · Crăciun 2026</span>
          {confirmWipe ? (
            <span>
              Ștergi toate datele din acest browser?{" "}
              <TextButton className="!min-h-8 text-xs" onClick={wipe}>
                Da, șterge
              </TextButton>{" "}
              <TextButton className="!min-h-8 text-xs" onClick={() => setConfirmWipe(false)}>
                Nu
              </TextButton>
            </span>
          ) : (
            <TextButton className="!min-h-8 text-xs" onClick={() => setConfirmWipe(true)}>
              Șterge datele locale
            </TextButton>
          )}
        </footer>
      </>
    );
  }
}
