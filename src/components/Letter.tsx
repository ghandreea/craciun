import type { ReactNode } from "react";
import { Icon, P } from "./ui";
import { hostOf, type Wish } from "@/lib/store";

export function Letter({
  intro,
  name,
  wishes,
  emptyText,
  linkLabel,
  renderExtra,
}: {
  intro: string;
  name: string;
  wishes: Wish[];
  emptyText: string;
  linkLabel: string;
  renderExtra?: (w: Wish) => ReactNode;
}) {
  return (
    <article className="letter-paper relative min-w-0 rounded-[3px] border border-line bg-paper px-[18px] pt-[26px] pb-[22px] font-serif shadow-[0_10px_30px_var(--shadow)] min-[421px]:px-[23px] min-[421px]:pt-7 sm:px-[29px] sm:pt-[31px] sm:pb-[26px]">
      <div className="mb-[26px] flex items-center justify-between gap-3.5">
        <span className="font-sans text-[11px] leading-[1.7] tracking-[1.3px] text-gold uppercase">
          Crăciun · 2026
          <br />
          Poșta dorințelor
        </span>
        <span
          className="flex min-h-[60px] w-[52px] rotate-[5deg] flex-col items-center justify-center gap-1 border border-dashed border-red font-sans text-[11px] leading-snug text-red min-[421px]:min-h-[69px] min-[421px]:w-[61px]"
          aria-hidden="true"
        >
          <Icon d={P.snow} className="size-[25px]" />
          25 DEC
        </span>
      </div>
      <h2 className="mb-4 text-[27px] leading-[1.3] text-green italic">Dragă Moș Crăciun,</h2>
      <p className="mb-[21px] text-[15px] leading-[1.85] whitespace-pre-wrap text-muted">{intro}</p>
      <div>
        {wishes.map((w, i) => (
          <section key={w.id} className="border-t border-line py-[17px]">
            <div className="flex items-start gap-3">
              <span className="min-w-[22px] text-[22px] leading-[1.4] text-gold italic" aria-hidden="true">
                {i + 1}.
              </span>
              <div className="min-w-0">
                <h3 className="text-[17px] leading-[1.55] font-normal">{w.title}</h3>
                {w.url && (
                  <a
                    className="inline-flex min-h-10 items-center gap-1.5 py-[5px] font-sans text-[13px] text-red underline underline-offset-4"
                    href={w.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {linkLabel} · {hostOf(w.url)}
                    <Icon d={P.external} className="size-3.5" />
                  </a>
                )}
              </div>
            </div>
            {renderExtra?.(w)}
          </section>
        ))}
        {wishes.length === 0 && <p className="font-sans text-xs text-muted">{emptyText}</p>}
      </div>
      <div className="mt-[22px] text-sm text-muted">
        Cu drag,<span className="block text-[27px] leading-normal text-green italic">{name}</span>
      </div>
      <p className="mt-[21px] border-t border-line pt-3.5 text-xs leading-[1.7] text-muted italic">
        P.S. Cel mai frumos cadou este să fim împreună.
      </p>
    </article>
  );
}
