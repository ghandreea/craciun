// Romanian messages for server error codes. Anything unknown gets a generic message.
const ERRORS: Record<string, string> = {
  not_authenticated: "Sesiunea a expirat. Conectează-te din nou.",
  forbidden: "Nu ai acces la această acțiune.",
  invalid_name: "Scrie un nume între 1 și 60 de caractere.",
  invalid_email: "Adresa de e-mail nu pare corectă.",
  already_member: "Această persoană face deja parte din familie.",
  profile_required: "Confirmă mai întâi numele tău.",
  email_not_verified: "Adresa ta de e-mail nu este verificată încă.",
  invitation_invalid: "Linkul de invitație nu este valid.",
  invitation_wrong_email: "Invitația este pentru altă adresă de e-mail. Conectează-te cu adresa care a primit invitația.",
  invitation_used: "Invitația a fost deja folosită.",
  invitation_revoked: "Invitația a fost anulată de organizator.",
  invitation_expired: "Invitația a expirat. Cere organizatorului un link nou.",
  already_reserved: "Cineva a rezervat deja acest cadou.",
  own_gift: "Nu îți poți rezerva propriile cadouri.",
  gift_not_found: "Cadoul nu mai este disponibil.",
  reservation_not_found: "Rezervarea nu mai există.",
  need_three_participants: "Sunt necesari cel puțin trei participanți.",
  participant_not_member: "Toți participanții trebuie să fie membri ai familiei.",
  already_drawn: "Tragerea la sorți a fost deja făcută.",
  not_drawn: "Tragerea la sorți nu a avut loc încă.",
  nothing_to_remove: "Nu există membri de eliminat.",
  already_undone: "Această acțiune a fost deja anulată.",
  undo_expired: "Anularea nu mai este posibilă după 7 zile.",
  stale: "Cadoul a fost modificat între timp, pe alt dispozitiv. Am încărcat varianta nouă.",
  invalid_url: "Linkul nu este valid. Folosește o adresă care începe cu https://.",
  blocked_destination: "Acest link nu poate fi deschis de server.",
  fetch_failed: "Nu am putut deschide pagina produsului.",
  not_html: "Linkul nu duce la o pagină de produs.",
  http_error: "Magazinul nu a răspuns la cerere.",
  shop_blocked: "Magazinul nu permite preluarea automată a pozei.",
  timeout: "Pagina produsului a răspuns prea greu.",
  rate_limited: "Prea multe importuri într-un minut. Încearcă puțin mai târziu.",
};

export function errorText(e: unknown): string {
  const msg = typeof e === "string" ? e : e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (ERRORS[msg]) return ERRORS[msg];
  if (/fetch|network/i.test(msg)) return "Nu am putut contacta serverul. Verifică conexiunea la internet.";
  return "A apărut o eroare. Încearcă din nou.";
}

export const OCCASIONS: Record<string, string> = {
  craciun: "Crăciun",
  zi_de_nastere: "Zi de naștere",
  alta: "Altă ocazie",
};

export function formatPrice(price: number | null, currency: string | null): string | null {
  if (price === null || price === undefined) return null;
  const n = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: price % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(Number(price));
  const cur = currency === "RON" ? "lei" : currency ?? "";
  return `${n} ${cur}`.trim();
}

export function formatDate(iso: string, withTime = false): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return new Intl.DateTimeFormat("ro-RO", withTime ? { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "long", year: "numeric" }).format(d);
}

export function retailerOf(url: string | null, retailer: string | null): string | null {
  if (retailer) return retailer;
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function safeHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}
