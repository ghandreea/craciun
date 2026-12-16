import Link from "next/link";
import type { ReactNode } from "react";

export const CONTACT_EMAIL = "rus.andreea86@gmail.com";
export const UPDATED = "16 decembrie 2026";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="legal-page">
      <Link className="legal-back" href="/">← Înapoi la Un strop de magie</Link>
      <h1>{title}</h1>
      <p className="muted small">Ultima actualizare: {UPDATED}</p>
      {children}
    </main>
  );
}

export function LegalLinks() {
  return (
    <p className="legal-links small muted">
      <Link href="/confidentialitate">Politica de confidențialitate</Link> · <Link href="/termeni">Termeni de utilizare</Link>
    </p>
  );
}
