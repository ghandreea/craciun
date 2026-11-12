"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button, ErrorText, Field, Help, Icon, inputCls, P, PageHeading, Small } from "./ui";
import { findPairs, memberOf, myGiftList, pubOf, type Family } from "@/lib/store";
import type { Act, Nav } from "./types";

export function SecretSanta({
  f,
  me,
  act,
  nav,
  openInvite,
}: {
  f: Family;
  me: string;
  act: Act;
  nav: Nav;
  openInvite: () => void;
}) {
  const [derr, setDerr] = useState("");
  const org = f.organizer === me;
  const S = f.santa;
  const d = f.draw;
  const lock = !!d || !org;
  const sel = f.members.filter((m) => !S.skip.includes(m.id));
  const exA = S.a || sel[0]?.id;
  const exB = S.b || sel[1]?.id;

  const drawNames = (e: FormEvent) => {
    e.preventDefault();
    if (!org || d) return;
    const ids = sel.map((m) => m.id);
    const ex = new Set<string>();
    if (ids.length < 3) return setDerr("Alege cel puțin 3 participanți.");
    if (S.excl) {
      const a = S.a || ids[0];
      const b = S.b || ids[1];
      if (a === b) return setDerr("Alege doi membri diferiți pentru excludere.");
      ex.add(a + ":" + b);
      ex.add(b + ":" + a);
    }
    const pairs = findPairs(ids, ex);
    if (!pairs) return setDerr("Această excludere nu permite o repartizare. Schimbă perechea sau adaugă participanți.");
    act((f) => (f.draw = { pairs, budget: f.santa.budget, date: f.santa.date, seen: {} }));
    setDerr("");
  };

  const inDraw = !!d && !!d.pairs[me];
  const seen = inDraw && !!d.seen[me];

  return (
    <>
      <PageHeading
        eyebrow={`Secret Santa · ${f.name}`}
        title="Cine va primi surpriza ta?"
        sub="Fiecare primește în privat un singur nume."
      />
      <div className="grid grid-cols-1 items-start gap-[18px] sm:grid-cols-2 md:gap-[25px]">
        <section className="min-w-0 rounded-xl border border-line bg-panel p-4 min-[421px]:p-[22px]">
          <h2 className="mb-[11px] text-[15px] font-semibold">
            {d
              ? "Extragerea este încheiată"
              : org
                ? "Pregătește tragerea la sorți"
                : "Extragerea o pornește organizatorul"}
          </h2>
          <form onSubmit={drawNames}>
            <div className="grid grid-cols-1 gap-3 min-[421px]:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] md:grid-cols-1 lg:grid-cols-[minmax(0,.75fr)_minmax(0,1fr)]">
              <Field label="Buget · lei" htmlFor="s-budget">
                <input
                  className={inputCls}
                  id="s-budget"
                  type="number"
                  min={1}
                  max={100000}
                  value={S.budget}
                  disabled={lock}
                  onChange={(e) => {
                    const v = e.target.value;
                    act((f) => (f.santa.budget = v));
                  }}
                />
              </Field>
              <Field label="Schimbul de cadouri" htmlFor="s-date">
                <input
                  className={inputCls}
                  id="s-date"
                  type="date"
                  value={S.date}
                  disabled={lock}
                  onChange={(e) => {
                    const v = e.target.value;
                    act((f) => (f.santa.date = v));
                  }}
                />
              </Field>
            </div>
            <span className="mb-[7px] block text-[13px] font-semibold">Participanți</span>
            <div className="mt-[9px] mb-3.5 border-t border-line">
              {f.members.map((m) => (
                <label
                  key={m.id}
                  className="flex min-h-[46px] items-center gap-2.5 border-b border-line py-[9px] text-[13px]"
                >
                  <input
                    type="checkbox"
                    className="size-[17px] shrink-0 accent-green"
                    checked={!S.skip.includes(m.id)}
                    disabled={lock || m.id === me}
                    onChange={() =>
                      act((f) => {
                        const s = f.santa;
                        s.skip = s.skip.includes(m.id) ? s.skip.filter((x) => x !== m.id) : [...s.skip, m.id];
                        s.a = s.b = "";
                      })
                    }
                  />
                  <span>
                    {m.name}
                    {m.id === me && " (tu)"}
                  </span>
                  <span className="ml-auto text-right text-xs text-muted">
                    {pubOf(f, m.id) ? "Are scrisoare" : "Fără scrisoare"}
                  </span>
                </label>
              ))}
            </div>
            {!lock && (
              <>
                <label className="my-4 flex min-h-11 items-start gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    className="size-[17px] shrink-0 accent-green"
                    checked={S.excl}
                    onChange={() => act((f) => (f.santa.excl = !f.santa.excl))}
                  />
                  <span>Exclude o pereche în ambele sensuri</span>
                </label>
                {S.excl && (
                  <div className="mb-[18px] grid grid-cols-[minmax(0,1fr)_20px_minmax(0,1fr)] items-center gap-1.5">
                    <select
                      className={inputCls}
                      aria-label="Primul membru al perechii"
                      value={exA}
                      onChange={(e) => {
                        const v = e.target.value;
                        act((f) => (f.santa.a = v));
                      }}
                    >
                      {sel.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <span className="text-center" aria-hidden="true">
                      ↔
                    </span>
                    <select
                      className={inputCls}
                      aria-label="Al doilea membru al perechii"
                      value={exB}
                      onChange={(e) => {
                        const v = e.target.value;
                        act((f) => (f.santa.b = v));
                      }}
                    >
                      {sel.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}
            {derr && <ErrorText>{derr}</ErrorText>}
            {d && org && (
              <Button
                onClick={() => {
                  act((f) => (f.draw = null));
                  setDerr("");
                }}
              >
                <Icon d={P.undo} />
                Reia extragerea
              </Button>
            )}
            {!d && org && sel.length < 3 && (
              <>
                <Small>Ai nevoie de cel puțin 3 participanți.</Small>
                <Button variant="primary" className="mt-2" onClick={openInvite}>
                  Invită familia
                </Button>
              </>
            )}
            {!d && org && sel.length >= 3 && (
              <Button type="submit" variant="primary" wide>
                <Icon d={P.shuffle} />
                Trage numele
              </Button>
            )}
          </form>
          <Help icon={P.shield}>Fiecare oferă și primește un singur cadou. Rezultatele celorlalți rămân ascunse.</Help>
        </section>

        <SecretEnvelope f={f} me={me} act={act} nav={nav} state={!d ? "none" : !inDraw ? "out" : !seen ? "sealed" : "open"} />
      </div>
    </>
  );
}

function SecretEnvelope({
  f,
  me,
  act,
  nav,
  state,
}: {
  f: Family;
  me: string;
  act: Act;
  nav: Nav;
  state: "none" | "out" | "sealed" | "open";
}) {
  const h2 = "mb-[15px] max-w-[340px] font-serif text-2xl leading-[1.3] text-cream min-[421px]:text-[28px]";
  const p = "max-w-[345px] text-[15px] leading-[1.75] text-mist";
  const creamBtn = "mt-[22px]";

  let body: ReactNode = null;
  if (state === "none")
    body = (
      <>
        <h2 className={h2}>
          O mică surpriză.
          <br />
          Un mare secret.
        </h2>
        <p className={p}>Fiecare oferă și primește un cadou. Nimeni nu se extrage pe sine.</p>
      </>
    );
  else if (state === "out")
    body = (
      <>
        <h2 className={h2}>Nu participi la extragere.</h2>
        <p className={p}>Organizatorul a pregătit extragerea fără tine. Poți totuși rezerva cadouri din scrisori.</p>
      </>
    );
  else if (state === "sealed")
    body = (
      <>
        <h2 className={h2}>Plicul tău e pregătit.</h2>
        <p className={p}>Descoperă cui îi vei pregăti o surpriză de Crăciun.</p>
        <Button variant="cream" className={creamBtn} onClick={() => act((f) => (f.draw!.seen[me] = true))}>
          <Icon d={P.openMail} />
          Deschide plicul meu
        </Button>
      </>
    );
  else {
    const d = f.draw!;
    const rc = memberOf(f, d.pairs[me])!;
    const g = myGiftList(f, me).filter((x) => x.m.id === rc.id);
    const bought = g.some((x) => x.r.status === "bought");
    const date = new Date(d.date + "T12:00:00").toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
    body = (
      <>
        <p className={p}>Pregătești un cadou pentru</p>
        <h2 className="mt-[7px] mb-[15px] font-serif text-[34px] leading-[1.3] text-cream italic min-[421px]:text-[40px]">
          {rc.name}
        </h2>
        <p className={p}>
          Buget orientativ: {d.budget} lei
          <br />
          Schimbul de cadouri: {date}
        </p>
        {pubOf(f, rc.id) ? (
          <Button variant="cream" className={creamBtn} onClick={() => nav("family", rc.id)}>
            Citește scrisoarea
          </Button>
        ) : (
          <p className={`${p} mt-4`}>Încă nu și-a publicat scrisoarea.</p>
        )}
        {g.length > 0 && (
          <div className="mt-5 rounded-[7px] border border-sage p-3 text-[13px] text-mist">
            <span>{bought ? "Ai cumpărat un cadou." : "Ai rezervat un cadou."}</span>
            <br />
            <Button variant="cream" className="mt-2.5" onClick={() => nav("gifts")}>
              Vezi cadourile mele
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <section
      className="min-h-[330px] rounded-xl bg-sbg p-[22px] text-cream min-[421px]:p-[27px]"
      aria-label="Plicul tău Secret Santa"
    >
      <div className="mb-[25px] flex items-center justify-between gap-4">
        <span className="text-[11px] leading-normal font-medium tracking-[1.4px] text-wheat uppercase">
          Plicul tău Secret Santa
        </span>
        <span className="grid size-12 place-items-center rounded-full border border-sage text-cream">
          <Icon d={P.mail} className="size-[22px]" />
        </span>
      </div>
      {body}
      <div className="mt-6 flex items-start gap-2 border-t border-sage pt-[19px] text-[13px] leading-[1.7] text-mist">
        <Icon d={P.lock} className="mt-[3px] size-4" />
        <span>
          Doar tu îți vezi rezultatul.
          <br />
          Organizatorul nu vede lista perechilor.
        </span>
      </div>
    </section>
  );
}
