"use client";

import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, Help, Icon, inputCls, Notice, P, PageHeading, Small, Status, TextButton } from "./ui";
import { Letter } from "./Letter";
import { hostOf, isBookish, isDirty, letterOf, memberOf, parseUrl, uid, type Family } from "@/lib/store";
import type { Act } from "./types";

export function Compose({
  f,
  me,
  act,
  notice,
  setNotice,
}: {
  f: Family;
  me: string;
  act: Act;
  notice: boolean;
  setNotice: (v: boolean) => void;
}) {
  const [msg, setMsg] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [werr, setWerr] = useState("");
  const mem = memberOf(f, me)!;
  const l = letterOf(f, me);

  const change = (fn: Parameters<Act>[0]) => {
    act(fn);
    setNotice(false);
  };

  const addWish = (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    const u = parseUrl(url);
    if (!t) return setWerr("Scrie numele cadoului sau al experienței.");
    if (u === null) return setWerr("Verifică linkul. Folosește o adresă http sau https validă.");
    change((_f, _d, ensure) => ensure(me).wishes.push({ id: "w" + uid(), title: t, url: u }));
    setTitle("");
    setUrl("");
    setWerr("");
  };

  const publish = () => {
    if (!mem.name.trim() || !l.wishes.length) {
      setWerr(!l.wishes.length ? "Adaugă cel puțin o dorință." : "");
      return;
    }
    act((f, d, ensure) => {
      const m = memberOf(f, me)!;
      const lt = ensure(me);
      m.name = m.name.trim();
      d.users[d.session!.email].name = m.name;
      const keep = new Set(lt.wishes.map((w) => w.id));
      lt.pub?.wishes.forEach((w) => {
        if (!keep.has(w.id)) delete f.res[w.id];
      });
      lt.pub = { name: m.name, intro: lt.intro, wishes: structuredClone(lt.wishes) };
    });
    setNotice(true);
    setWerr("");
  };

  return (
    <>
      <PageHeading
        eyebrow="Dorințele tale, într-o scrisoare"
        title="Ce ți-ai dori anul acesta?"
        sub="Adaugă idei. Scrisoarea prinde contur pe loc."
        action={
          <Button variant="primary" onClick={publish}>
            <Icon d={P.send} />
            {l.pub ? "Actualizează scrisoarea" : "Publică scrisoarea"}
          </Button>
        }
      />
      {notice && <Notice icon={P.check}>Scrisoarea ta este publicată și poate fi citită de familie.</Notice>}
      <div className="grid grid-cols-1 items-start gap-[18px] sm:grid-cols-[minmax(0,.88fr)_minmax(0,1.12fr)] md:gap-[27px]">
        <section
          className="min-w-0 rounded-xl border border-line bg-panel p-4 min-[421px]:p-[22px]"
          aria-label="Completează dorințele"
        >
          <Field label="Numele din scrisoare" htmlFor="author">
            <input
              className={inputCls}
              id="author"
              maxLength={40}
              autoComplete="given-name"
              value={mem.name}
              onChange={(e) => {
                const v = e.target.value;
                change((f, d) => {
                  memberOf(f, me)!.name = v;
                  d.users[d.session!.email].name = v;
                });
              }}
            />
          </Field>
          <TextButton aria-expanded={msg} onClick={() => setMsg(!msg)}>
            <Icon d={P.pen} />
            Personalizează mesajul
          </TextButton>
          {msg && (
            <Field label="Mesaj pentru Moș Crăciun" htmlFor="message">
              <textarea
                className={`${inputCls} min-h-[98px] resize-y`}
                id="message"
                maxLength={500}
                value={l.intro}
                onChange={(e) => {
                  const v = e.target.value;
                  change((_f, _d, ensure) => (ensure(me).intro = v));
                }}
              />
            </Field>
          )}
          <h2 className="mt-[18px] mb-[11px] text-[15px] font-semibold">Dorințele mele · {l.wishes.length}</h2>
          <div>
            {l.wishes.map((w) => (
              <div key={w.id} className="flex items-center gap-2.5 border-b border-line py-2.5">
                <span className="grid h-[39px] w-[35px] shrink-0 place-items-center rounded-[5px] bg-soft text-green">
                  <Icon d={isBookish(w.title) ? P.book : P.gift} />
                </span>
                <div className="min-w-0 flex-1">
                  <div>{w.title}</div>
                  <Small>{w.url ? hostOf(w.url) : "Cadou sau experiență · fără link"}</Small>
                </div>
                <button
                  type="button"
                  className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-md text-muted hover:bg-softred hover:text-red"
                  aria-label={"Șterge " + w.title}
                  onClick={() =>
                    change((_f, _d, ensure) => {
                      const lt = ensure(me);
                      lt.wishes = lt.wishes.filter((x) => x.id !== w.id);
                    })
                  }
                >
                  <Icon d={P.x} />
                </button>
              </div>
            ))}
          </div>
          <form className="pt-[18px]" onSubmit={addWish}>
            <h3 className="mb-[13px] text-sm font-medium">Mai pune o dorință pe listă</h3>
            <Field label="Cadoul dorit" htmlFor="wtitle">
              <input
                className={inputCls}
                id="wtitle"
                placeholder="Un obiect, o carte, o experiență…"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field
              label={
                <>
                  Link <span className="text-xs font-normal text-muted">(opțional)</span>
                </>
              }
              htmlFor="wurl"
            >
              <input
                className={inputCls}
                id="wurl"
                placeholder="https://magazin.ro/cadou"
                inputMode="url"
                autoComplete="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </Field>
            {werr && <ErrorText>{werr}</ErrorText>}
            <Button type="submit" wide>
              <Icon d={P.plus} />
              Adaugă dorința
            </Button>
          </form>
          <Help icon={P.lock}>Doar tu poți edita. Familia vede scrisoarea după publicare.</Help>
        </section>
        <section aria-label="Previzualizarea scrisorii">
          <div className="mb-[11px] flex items-center justify-between gap-2 text-xs text-muted">
            Scrisoarea ta
            <Status>{l.pub ? (isDirty(f, me) ? "Modificări nepublicate" : "Publicată") : "În lucru"}</Status>
          </div>
          <Letter
            intro={l.intro}
            name={mem.name || "Numele tău"}
            wishes={l.wishes}
            linkLabel="Vezi ideea"
            emptyText="Adaugă prima dorință. Va apărea aici, în scrisoare."
          />
        </section>
      </div>
    </>
  );
}
