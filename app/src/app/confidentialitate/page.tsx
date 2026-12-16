import type { Metadata } from "next";
import { CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Politica de confidențialitate · Un strop de magie", robots: { index: true, follow: true } };

export default function Page() {
  return (
    <LegalPage title="Politica de confidențialitate">
      <p>Un strop de magie este o aplicație privată pentru liste de cadouri în familie. Această pagină explică ce date păstrăm, de ce și cum le poți șterge.</p>

      <h2>Ce date păstrăm</h2>
      <ul>
        <li>Adresa de e-mail și numele afișat, ca să te poți conecta și ca familia să te recunoască.</li>
        <li>Dacă te conectezi cu Google: doar adresa de e-mail, numele și identificatorul contului Google. Nu avem acces la parola ta, la Gmail, la Drive sau la alte date Google.</li>
        <li>Familiile din care faci parte și invitațiile trimise sau primite.</li>
        <li>Cadourile pe care le adaugi: titlu, link, poză, preț și magazin.</li>
        <li>Rezervările și cumpărăturile tale pentru cadourile altora și tragerea la sorți Secret Santa.</li>
      </ul>

      <h2>Cine vede datele</h2>
      <ul>
        <li>Membrii familiei tale văd lista ta de cadouri.</li>
        <li>Nu vezi niciodată cine ți-a rezervat un cadou. Ceilalți văd doar că un cadou este rezervat, nu de către cine.</li>
        <li>La Secret Santa, fiecare își vede doar propria persoană.</li>
        <li>Nu vindem, nu închiriem și nu folosim datele pentru reclame.</li>
      </ul>

      <h2>Unde sunt păstrate</h2>
      <p>Datele sunt păstrate la Supabase (bază de date, conturi și poze) și aplicația rulează la Vercel. Când lipești un link de produs, serverul nostru deschide pagina respectivă doar ca să preia titlul, poza și prețul.</p>
      <p>Browserul tău păstrează local doar preferințe de afișare, de exemplu familia aleasă ultima dată, și sesiunea de conectare.</p>

      <h2>Cât timp și cum le ștergi</h2>
      <p>Păstrăm datele cât timp ai cont. Poți cere oricând ștergerea contului și a tuturor datelor tale scriind la <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Le ștergem în cel mult 30 de zile.</p>

      <h2>Drepturile tale</h2>
      <p>Conform GDPR, poți cere acces la datele tale, corectarea sau ștergerea lor și poți depune o plângere la ANSPDCP. Pentru orice întrebare, scrie la <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </LegalPage>
  );
}
