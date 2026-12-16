import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Termeni de utilizare · Un strop de magie", robots: { index: true, follow: true } };

export default function Page() {
  return (
    <LegalPage title="Termeni de utilizare">
      <p>Un strop de magie este o aplicație gratuită, făcută pentru familie, ca să ne organizăm cadourile de sărbători.</p>
      <ul>
        <li>Folosește aplicația doar pentru liste de cadouri și invită doar persoane pe care le cunoști.</li>
        <li>Ești responsabil pentru ce adaugi în listă, inclusiv pozele încărcate și linkurile.</li>
        <li>Prețurile și pozele preluate din magazine pot fi greșite sau vechi. Verifică-le pe site-ul magazinului înainte să cumperi.</li>
        <li>Aplicația este oferită „ca atare”, fără garanții. Putem schimba sau opri aplicația oricând.</li>
        <li>Poți cere oricând ștergerea contului la <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</li>
      </ul>
      <p>Cum folosim datele tale este descris în <Link href="/confidentialitate">Politica de confidențialitate</Link>.</p>
    </LegalPage>
  );
}
