"use client";

import { useState, type FormEvent } from "react";
import { Brand, Button, ErrorText, Field, Help, Icon, inputCls, P, Small, TextButton } from "./ui";
import { joinFamily, newCode, newFamily, seedDemo, uid, type DB } from "@/lib/store";

type Props = {
  db: DB;
  update: (fn: (d: DB) => void) => DB;
  onEnter: (d: DB) => void;
  initialIntent: "signup" | "login";
};

const stepCls = "mb-2.5 text-[11px] tracking-[1.2px] text-red uppercase";
const titleCls = "mb-2.5 font-serif text-[26px] leading-tight";
const footCls = "mt-[17px] flex flex-wrap items-center justify-between gap-2 border-t border-line pt-[15px]";

export function AuthScreen({ db, update, onEnter, initialIntent }: Props) {
  const [step, setStep] = useState<"register" | "verify" | "family">("register");
  const [intent, setIntent] = useState(initialIntent);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [entered, setEntered] = useState("");
  const [err, setErr] = useState("");
  const [fmode, setFmode] = useState<"create" | "join">("create");
  const [fname, setFname] = useState("Familia noastră");
  const [icode, setIcode] = useState("");
  const su = intent === "signup";

  const submitRegister = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const em = email.trim().toLowerCase();
    const exists = !!db.users[em];
    if (su && !n) return setErr("Indică numele pe care îl vei folosi în familie.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return setErr("Verifică adresa de email.");
    if (su && exists) return setErr("Există deja un cont cu acest email. Intră în cont.");
    if (!su && !exists) return setErr("Nu am găsit un cont cu acest email. Creează unul.");
    setName(n);
    setEmail(em);
    setErr("");
    setEntered("");
    setCode(newCode());
    setStep("verify");
  };

  const submitVerify = (e: FormEvent) => {
    e.preventDefault();
    if (entered.trim() !== code) return setErr("Codul nu este corect.");
    if (!su) {
      return onEnter(update((d) => (d.session = { email, userId: d.users[email].id })));
    }
    let joined = false;
    const next = update((d) => {
      const u = { id: uid(), name, email, familyId: null };
      d.users[email] = u;
      const f = Object.values(d.families).find((x) => x.members.some((m) => m.email.toLowerCase() === email));
      if (f) {
        joinFamily(f, u);
        d.session = { email, userId: u.id };
        joined = true;
      }
    });
    if (joined) return onEnter(next);
    setErr("");
    setStep("family");
  };

  const submitFamily = (e: FormEvent) => {
    e.preventDefault();
    if (fmode === "join") {
      const f = Object.values(db.families).find((x) => x.code === icode.trim().toUpperCase());
      if (!f) return setErr("Codul invitației nu este valid.");
      onEnter(
        update((d) => {
          const u = d.users[email];
          joinFamily(d.families[f.id], u);
          d.session = { email, userId: u.id };
        }),
      );
    } else {
      if (!fname.trim()) return;
      onEnter(
        update((d) => {
          const u = d.users[email];
          u.familyId = newFamily(d, fname.trim(), u).id;
          d.session = { email, userId: u.id };
        }),
      );
    }
  };

  const benefits = [
    { d: P.mail, t: "Scrisori pentru fiecare membru" },
    { d: P.gift, t: "Cadouri rezervate în secret" },
    { d: P.shuffle, t: "Secret Santa cu plicuri private" },
  ];

  return (
    <>
      <header className="flex items-center justify-between gap-4 px-4 pt-[18px] pb-3.5 sm:px-7 sm:pt-[21px] sm:pb-[17px]">
        <Brand />
        <span className="text-xs text-muted">Crăciun 2026</span>
      </header>
      <div className="grid grid-cols-1 items-start gap-[25px] px-4 pt-4 pb-[26px] sm:grid-cols-[minmax(0,1fr)_minmax(0,.95fr)] sm:px-[22px] sm:pt-5 sm:pb-8 md:gap-[42px] md:px-[30px] md:pt-6 md:pb-[38px]">
        <section>
          <div className="mb-1.5 text-[11px] font-semibold tracking-[1.4px] text-red uppercase">Un mic ritual de familie</div>
          <h1 className="font-serif text-[31px] leading-[1.2] tracking-[-0.5px] sm:max-w-[360px] sm:text-[37px]">
            Crăciunul se scrie împreună.
          </h1>
          <p className="mt-4 max-w-[350px] text-[15px] leading-[1.65] text-muted">
            Un loc pentru dorințe, scrisori către Moș Crăciun și cadouri alese cu drag.
          </p>
          <div className="mt-7 hidden gap-[13px] text-sm sm:grid">
            {benefits.map((b) => (
              <div key={b.t} className="flex items-center gap-2.5">
                <span className="text-red">
                  <Icon d={b.d} />
                </span>
                {b.t}
              </div>
            ))}
          </div>
          <div
            className="mt-[30px] mr-6 ml-[7px] hidden -rotate-3 rounded-[3px] border border-line bg-paper px-[25px] pt-[23px] pb-5 font-serif text-[21px] leading-[1.6] text-green italic shadow-[0_10px_25px_var(--shadow)] sm:block"
            aria-hidden="true"
          >
            Dragă Moș Crăciun,
            <span className="mt-2 block font-sans text-xs leading-[1.6] text-muted not-italic">
              Anul acesta, cel mai mult mi-aș dori
              <br />
              să fim împreună. Și, poate, o mică surpriză…
            </span>
          </div>
        </section>

        <section
          className="rounded-xl border border-line bg-panel px-4 py-5 min-[421px]:p-[26px]"
          aria-label="Înregistrare și autentificare"
        >
          {step === "register" && (
            <>
              <div className={stepCls}>{su ? "Pasul 1 din 3 · Contul tău" : "Pasul 1 din 2 · Autentificare"}</div>
              <h2 className={titleCls}>{su ? "Bine ai venit!" : "Bine ai revenit!"}</h2>
              <Small>
                {su
                  ? "Creează-ți contul pentru scrisori, cadouri și mici surprize."
                  : "Intră în cont folosind adresa ta de email."}
              </Small>
              <form className="mt-[23px]" onSubmit={submitRegister}>
                {su && (
                  <Field label="Numele tău" htmlFor="reg-name">
                    <input
                      className={inputCls}
                      id="reg-name"
                      autoComplete="given-name"
                      placeholder="Ex. Andreea"
                      maxLength={40}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Field>
                )}
                <Field label="Adresa de email" htmlFor="reg-email">
                  <input
                    className={inputCls}
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nume@exemplu.ro"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                {err && <ErrorText>{err}</ErrorText>}
                <Button type="submit" variant="primary" wide>
                  Continuă cu emailul <Icon d={P.arrowRight} />
                </Button>
                <Help icon={P.key}>Fără parolă. Confirmi adresa cu un cod de acces.</Help>
              </form>
              <div className={footCls}>
                <Small>{su ? "Ai deja cont?" : "Nu ai încă un cont?"}</Small>
                <TextButton
                  onClick={() => {
                    setIntent(su ? "login" : "signup");
                    setErr("");
                  }}
                >
                  {su ? "Intră în cont" : "Creează un cont"}
                </TextButton>
              </div>
            </>
          )}

          {step === "verify" && (
            <>
              <div className={stepCls}>Pasul 2 din {su ? "3" : "2"} · Confirmare</div>
              <h2 className={titleCls}>Verifică adresa de email</h2>
              <Small>
                Introdu codul de acces pentru
                <br />
                <strong>{email}</strong>.
              </Small>
              <div className="my-[13px] rounded-[7px] bg-soft px-3 py-2.5 text-[13px] text-green">
                Aplicația rulează local și nu poate trimite emailuri. Codul tău este: <strong>{code}</strong>
              </div>
              <form onSubmit={submitVerify}>
                <Field label="Cod de verificare · 6 cifre" htmlFor="ver-code">
                  <input
                    className={`${inputCls} text-center !text-[23px] tracking-[6px] min-[421px]:tracking-[9px]`}
                    id="ver-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={entered}
                    onChange={(e) => setEntered(e.target.value)}
                  />
                  {err && <ErrorText>{err}</ErrorText>}
                </Field>
                <Button type="submit" variant="primary" wide>
                  Confirmă și continuă <Icon d={P.arrowRight} />
                </Button>
              </form>
              <div className={footCls}>
                <TextButton
                  onClick={() => {
                    setStep("register");
                    setErr("");
                  }}
                >
                  Schimbă adresa
                </TextButton>
                <TextButton
                  onClick={() => {
                    setCode(newCode());
                    setEntered("");
                    setErr("");
                  }}
                >
                  Generează alt cod
                </TextButton>
              </div>
            </>
          )}

          {step === "family" && (
            <>
              <div className={stepCls}>Pasul 3 din 3 · Familia ta</div>
              <h2 className={titleCls}>Cum vrei să începi?</h2>
              <Small>Contul este confirmat. Pregătește un loc pentru cei dragi.</Small>
              <form className="mt-[23px]" onSubmit={submitFamily}>
                <div className="my-[18px] grid gap-2">
                  {(
                    [
                      ["create", "Creez o familie"],
                      ["join", "Am un cod de invitație"],
                    ] as const
                  ).map(([mode, label]) => (
                    <label
                      key={mode}
                      className="flex min-h-[46px] items-center gap-[9px] rounded-lg border border-line bg-paper px-3 py-2.5"
                    >
                      <input
                        type="radio"
                        name="fmode"
                        className="size-[17px] shrink-0 accent-green"
                        checked={fmode === mode}
                        onChange={() => {
                          setFmode(mode);
                          setErr("");
                        }}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                {fmode === "create" ? (
                  <>
                    <Field label="Numele familiei sau al grupului" htmlFor="fam-name">
                      <input
                        className={inputCls}
                        id="fam-name"
                        maxLength={60}
                        value={fname}
                        onChange={(e) => setFname(e.target.value)}
                      />
                    </Field>
                    <Small>Tu vei fi organizatorul. Vei primi un cod pe care îl poți da familiei.</Small>
                  </>
                ) : (
                  <>
                    <Field label="Codul invitației" htmlFor="inv-code">
                      <input
                        className={inputCls}
                        id="inv-code"
                        autoComplete="off"
                        value={icode}
                        onChange={(e) => setIcode(e.target.value)}
                      />
                    </Field>
                    <Small>Codul îl găsești în „Scrisorile familiei”, la organizator.</Small>
                  </>
                )}
                {err && <ErrorText>{err}</ErrorText>}
                <Button type="submit" variant="primary" wide className="mt-5">
                  {fmode === "create" ? "Creează familia" : "Acceptă invitația"} <Icon d={P.arrowRight} />
                </Button>
              </form>
            </>
          )}

          <div className="mt-[15px]">
            <TextButton onClick={() => onEnter(update((d) => seedDemo(d, name)))}>
              Explorează familia de exemplu
            </TextButton>
          </div>
        </section>
      </div>
    </>
  );
}
