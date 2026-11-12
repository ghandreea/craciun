"use client";

import { useState, type FormEvent } from "react";
import { Button, Field, Help, Icon, inputCls, Notice, P, PageHeading, Small, Status, TextButton } from "./ui";
import { Letter } from "./Letter";
import { memberOf, pubOf, uid, type Family as FamilyT } from "@/lib/store";
import type { Act, Nav } from "./types";

type Props = {
  f: FamilyT;
  me: string;
  act: Act;
  nav: Nav;
  readId: string | null;
  invOpen: boolean;
  setInvOpen: (v: boolean) => void;
};

export function Family(props: Props) {
  const { f, readId } = props;
  const pub = readId ? pubOf(f, readId) : null;
  const m = readId ? memberOf(f, readId) : null;
  return pub && m ? <Reader {...props} readId={m.id} /> : <Mailbox {...props} />;
}

function Reader({ f, me, act, nav, readId }: Props & { readId: string }) {
  const pub = pubOf(f, readId)!;
  const shop = readId !== me;
  const setRes = (id: string, status: "reserved" | "bought") =>
    act((f) => {
      const r = f.res[id];
      if (r && r.by === me) r.status = status;
    });

  return (
    <div className="mx-auto max-w-[660px]">
      <div className="mb-[18px]">
        <Button onClick={() => nav("family")}>
          <Icon d={P.arrowLeft} />
          Înapoi la scrisorile familiei
        </Button>
      </div>
      <Notice icon={P.eyeOff}>
        Doar cei care oferă cadouri văd rezervările. {pub.name} nu vede ce a fost rezervat sau cine se ocupă de cadou.
      </Notice>
      <Letter
        intro={pub.intro}
        name={pub.name}
        wishes={pub.wishes}
        linkLabel="Vezi în magazin"
        emptyText="Nicio dorință în scrisoare încă."
        renderExtra={(w) => {
          if (!shop) return null;
          const r = f.res[w.id];
          const bought = r?.by === me && r.status === "bought";
          const resCls = "mt-3 font-sans text-[13px]";
          if (!r)
            return (
              <div className={resCls}>
                <Button
                  onClick={() =>
                    act((f) => {
                      if (!f.res[w.id]) f.res[w.id] = { by: me, status: "reserved" };
                    })
                  }
                >
                  <Icon d={P.gift} />
                  Rezervă în secret
                </Button>
                <Small className="mt-[7px]">Rezervarea păstrează surpriza și evită cadourile duplicate.</Small>
              </div>
            );
          if (r.by !== me)
            return (
              <div className={`${resCls} rounded-lg bg-soft p-3.5 text-green`}>
                <Status icon={P.lock}>Rezervat</Status>
                <p className="mt-2 mb-3 text-xs">Un membru al familiei se ocupă deja de acest cadou.</p>
              </div>
            );
          return (
            <div className={`${resCls} rounded-lg bg-soft p-3.5 text-green`}>
              <Status icon={P.check}>{bought ? "Cumpărat de tine" : "Rezervat de tine"}</Status>
              <p className="mt-2 mb-3 text-xs">
                {pub.name} nu vede această rezervare. Cadoul apare în „Cadourile mele”.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 max-[420px]:[&>button]:flex-[1_1_100%]">
                {bought ? (
                  <Button onClick={() => setRes(w.id, "reserved")}>
                    <Icon d={P.undo} />
                    Revino la rezervat
                  </Button>
                ) : (
                  <>
                    <Button variant="primary" onClick={() => setRes(w.id, "bought")}>
                      <Icon d={P.bag} />
                      Am cumpărat cadoul
                    </Button>
                    <TextButton
                      onClick={() =>
                        act((f) => {
                          if (f.res[w.id]?.by === me) delete f.res[w.id];
                        })
                      }
                    >
                      Anulează rezervarea
                    </TextButton>
                  </>
                )}
              </div>
              <TextButton onClick={() => nav("gifts")}>Vezi cadourile mele</TextButton>
            </div>
          );
        }}
      />
      <Help icon={P.bag}>
        Cumpărarea se face pe site-ul magazinului. După achiziție, marchează cadoul ca fiind cumpărat.
      </Help>
    </div>
  );
}

function Mailbox({ f, me, act, nav, invOpen, setInvOpen }: Props) {
  const [iname, setIname] = useState("");
  const [iemail, setIemail] = useState("");
  const [ires, setIres] = useState("");
  const pubCount = f.members.filter((m) => pubOf(f, m.id)).length;

  const addMember = (e: FormEvent) => {
    e.preventDefault();
    const n = iname.trim();
    const em = iemail.trim().toLowerCase();
    if (!n || !em) return;
    if (f.members.some((m) => m.email.toLowerCase() === em)) return setIres("Această adresă este deja în familie.");
    act((f) => f.members.push({ id: uid(), name: n, email: em, joined: false }));
    setIres(
      `„${n}, te așteptăm în ${f.name}! Creează-ți un cont cu ${em} sau folosește codul ${f.code}.” ${n} a fost adăugat în familie.`,
    );
    setIname("");
    setIemail("");
  };

  return (
    <>
      <PageHeading
        eyebrow="Cutia poștală a familiei"
        title={f.name}
        sub="Deschide o scrisoare și descoperă dorințele celor dragi."
        action={
          <Button variant="primary" onClick={() => setInvOpen(true)}>
            <Icon d={P.userPlus} />
            Invită familia
          </Button>
        }
      />
      {invOpen && (
        <section className="mb-[22px] rounded-[10px] border border-line bg-panel p-[21px]">
          <h2 className="mb-[7px] font-serif text-[23px] leading-[1.4]">O invitație pentru cineva drag</h2>
          <p className="text-xs leading-relaxed text-muted">
            Codul familiei: <strong>{f.code}</strong>{" "}
            <TextButton
              className="!min-h-8"
              onClick={() => {
                try {
                  navigator.clipboard.writeText(f.code);
                } catch {}
              }}
            >
              <Icon d={P.copy} />
              Copiază codul
            </TextButton>{" "}
            · Persoana intră cu emailul ei sau cu acest cod.
          </p>
          <form className="mt-[18px]" onSubmit={addMember}>
            <div className="grid grid-cols-1 gap-3 min-[421px]:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] md:grid-cols-[minmax(0,.75fr)_minmax(0,1fr)]">
              <Field label="Numele membrului" htmlFor="g-name">
                <input
                  className={inputCls}
                  id="g-name"
                  maxLength={40}
                  value={iname}
                  onChange={(e) => setIname(e.target.value)}
                />
              </Field>
              <Field label="Adresa de email" htmlFor="g-email">
                <input
                  className={inputCls}
                  id="g-email"
                  type="email"
                  value={iemail}
                  onChange={(e) => setIemail(e.target.value)}
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" variant="primary">
                Adaugă în familie
              </Button>
              <TextButton onClick={() => setInvOpen(false)}>Închide</TextButton>
            </div>
          </form>
          {ires && (
            <Notice icon={P.mail} className="mt-4">
              {ires}
            </Notice>
          )}
          <Small className="mt-3">Nu se trimite niciun email. Trimite tu invitația și codul.</Small>
        </section>
      )}
      <div className="mb-[19px] flex flex-wrap justify-between gap-3 text-xs text-muted">
        <span>
          {pubCount} din {f.members.length} scrisori publicate
        </span>
        <span>Vizibile doar familiei</span>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[421px]:grid-cols-2 md:grid-cols-3 md:gap-[17px]">
        {f.members.map((m) => {
          const pub = pubOf(f, m.id);
          const isMe = m.id === me;
          const sub = pub
            ? pub.wishes.length + " dorințe de descoperit"
            : isMe
              ? "În lucru · doar tu o vezi"
              : m.joined
                ? "Încă nu a publicat"
                : "Invitat · încă nu a publicat";
          const btn = isMe
            ? pub
              ? "Editează scrisoarea"
              : "Continuă scrisoarea"
            : pub
              ? "Deschide scrisoarea"
              : "Așteptăm scrisoarea";
          return (
            <article
              key={m.id}
              className="min-w-0 rounded-lg border border-line bg-paper px-[18px] pt-[23px] pb-[17px] text-center"
            >
              <div
                className="envart relative mx-auto mb-4 h-[70px] w-[104px] overflow-hidden rounded border border-line bg-softred"
                aria-hidden="true"
              >
                <span className="absolute top-6 left-[38px] grid size-7 place-items-center rounded-full bg-red font-serif text-base text-panel italic">
                  {(m.name || "?").charAt(0)}
                </span>
              </div>
              <h2 className="mb-1 font-serif text-[22px] leading-[1.4]">
                {m.name}
                {isMe && <span className="text-xs text-muted"> (tu)</span>}
              </h2>
              <Small>{sub}</Small>
              <Button
                wide
                className="mt-[17px] text-xs"
                disabled={!pub && !isMe}
                onClick={() => (isMe ? nav("compose") : nav("family", m.id))}
              >
                {btn}
              </Button>
            </article>
          );
        })}
      </div>
      {f.members.length === 1 && (
        <p className="mt-[18px] text-sm leading-[1.65] text-muted">
          Familia ta începe cu tine. Invită-i pe cei dragi să își scrie dorințele.
        </p>
      )}
    </>
  );
}
