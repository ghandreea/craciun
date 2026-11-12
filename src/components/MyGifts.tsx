"use client";

import { Button, Eyebrow, Icon, Notice, P, PageHeading, Small, Status, TextButton } from "./ui";
import { hostOf, myGiftList, type Family } from "@/lib/store";
import type { Act, Nav } from "./types";

export function MyGifts({ f, me, act, nav }: { f: Family; me: string; act: Act; nav: Nav }) {
  const gifts = myGiftList(f, me);
  const setRes = (id: string, status: "reserved" | "bought") =>
    act((f) => {
      const r = f.res[id];
      if (r && r.by === me) r.status = status;
    });
  const cancel = (id: string) =>
    act((f) => {
      if (f.res[id]?.by === me) delete f.res[id];
    });

  return (
    <>
      <PageHeading
        eyebrow="Surprizele pe care le pregătești"
        title="Cadourile mele"
        sub="Aici găsești toate cadourile rezervate și cumpărate de tine."
      />
      <Notice icon={P.lock}>
        Această pagină este privată. Destinatarii cadourilor nu văd rezervările sau cumpărăturile tale.
      </Notice>
      <div className="grid max-w-[780px] gap-4">
        {gifts.map(({ m, p, w, r }) => {
          const bought = r.status === "bought";
          return (
            <article key={w.id} className="rounded-[10px] border border-line bg-paper p-4 min-[421px]:p-[21px]">
              <div className="mb-[7px] flex flex-wrap items-start justify-between gap-3">
                <Eyebrow>Pentru {p.name}</Eyebrow>
                <Status>{bought ? "Cumpărat" : "Rezervat de tine"}</Status>
              </div>
              <h2 className="mt-1.5 mb-2 font-serif text-[22px] leading-[1.4]">{w.title}</h2>
              {w.url && (
                <a
                  className="inline-flex min-h-10 items-center gap-1.5 py-[5px] text-[13px] text-red underline underline-offset-4"
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Vezi în magazin · {hostOf(w.url)}
                  <Icon d={P.external} className="size-3.5" />
                </a>
              )}
              <Small>{p.name} nu vede acest cadou în lista ta de rezervări.</Small>
              <div className="mt-4 flex flex-wrap items-center gap-2.5 max-[420px]:[&>button:not(:last-child)]:flex-[1_1_100%]">
                {bought ? (
                  <Button onClick={() => setRes(w.id, "reserved")}>Revino la rezervat</Button>
                ) : (
                  <Button variant="primary" onClick={() => setRes(w.id, "bought")}>
                    Am cumpărat cadoul
                  </Button>
                )}
                <Button onClick={() => nav("family", m.id)}>Vezi scrisoarea</Button>
                {!bought && <TextButton onClick={() => cancel(w.id)}>Anulează rezervarea</TextButton>}
              </div>
            </article>
          );
        })}
      </div>
      {gifts.length === 0 && (
        <section className="rounded-[10px] border border-dashed border-line px-[22px] py-[35px] text-center">
          <span className="mb-3 inline-block text-green">
            <Icon d={P.gift} className="size-[29px]" />
          </span>
          <h2 className="mb-2.5 font-serif text-[25px] leading-[1.3]">Încă nu ai rezervat un cadou.</h2>
          <p className="text-sm leading-[1.65] text-muted">Descoperă scrisorile familiei și alege o surpriză.</p>
          <Button variant="primary" className="mt-[19px]" onClick={() => nav("family")}>
            Vezi scrisorile familiei
          </Button>
        </section>
      )}
    </>
  );
}
