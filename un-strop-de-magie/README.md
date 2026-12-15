# Un strop de magie

Codul aplicației de liste de cadouri pentru familie.

- **[app](app/README.md)**: versiunea actuală, pe Supabase (autentificare, bază de date Postgres cu reguli de confidențialitate, imagini private) și Next.js. Rulează pe planuri gratuite, fără domeniu propriu. Instrucțiunile de configurare sunt în `app/README.md`.

- **[web](web/README.md)**: versiunea cu autentificare ChatGPT, bază de date D1, fotografii private în R2, invitații pe e-mail și Secret Santa verificat pe server.
- **[ios](ios/README.md)**: prototipul SwiftUI și proiectul Xcode. Acesta păstrează stocarea locală și încă nu utilizează serverul web. Exemplele din sursele publice folosesc nume fictive.

Aplicația Next.js „Dragă Moșule” din rădăcina repository-ului este prototipul anterior și se rulează separat. Instrucțiunile din `CLAUDE.md` despre coduri afișate pe ecran și lipsa unui server descriu acel prototip; versiunea din `web/` folosește autentificare și autorizare reale.

## Stare

Pagina de conectare a versiunii web este publică, iar invitațiile pentru membrii familiei sunt activate. Listele și fotografiile private sunt accesibile doar conturilor membre. Organizatorul poate pregăti o invitație pentru o anumită adresă de e-mail; destinatarul se conectează cu aceeași adresă și acceptă invitația. Trimiterea automată necesită un expeditor verificat; varianta manuală pregătește mesajul în aplicația de e-mail a organizatorului. Niciun e-mail real nu a fost trimis în cadrul testelor.

Datele familiei, cheile, tokenurile invitațiilor și fotografiile private nu sunt incluse în repository. Configurația se păstrează în variabilele securizate ale serviciului de găzduire.

## Pornire web

```sh
cd un-strop-de-magie/web
npm ci
npm test
npm run build
npm run validate
```

`npm run dev` permite verificarea interfeței locale. Autentificarea reală și datele comune funcționează în mediul Sites, cu identitate verificată și legăturile D1/R2. Pentru configurarea expeditorului și accesului consultă [web/README.md](web/README.md).

## Deschidere iOS

Deschide `ios/UnStropDeMagie.xcodeproj` în Xcode și selectează un simulator iPhone. Proiectul nativ nu a fost compilat cu un SDK iOS în această sesiune.

## Verificări la adăugarea în repository

- Web: 21 teste de autorizare și confidențialitate trecute; build și validare Worker reușite; schema D1 regenerată fără modificarea migrărilor existente; audit npm cu 0 vulnerabilități.
- Proiectul Next.js anterior: Next.js și eslint-config-next 16.5.1, React și React DOM 19.3.1; generarea tipurilor, verificarea TypeScript și ESLint reușite; audit npm cu 0 vulnerabilități. Configurațiile sale exclud cele două proiecte independente din acest director.
- iOS: verificate referințele datelor demonstrative și structura resurselor proiectului. Nu s-a rulat o compilare cu SDK iOS.

## Intrarea în aplicație

Utilizatorii își confirmă propriul nume după autentificare, apoi creează o familie sau acceptă o invitație. Invitația cere doar e-mailul, iar profilul persoanei se creează automat la acceptare. Invitațiile primite pot fi găsite și după conectarea directă în aplicație. Un cont poate aparține mai multor familii, cu date separate și selector de familie.

Listele existente fără un cont asociat sunt păstrate ca liste administrate, inclusiv pentru copii. Conturile și cadourile deja salvate sunt păstrate la actualizare. Autentificarea rămâne prin ChatGPT; expedierea automată a e-mailurilor necesită în continuare un expeditor verificat.

Versiunea actuală a trecut 21 de teste de autorizare și integrare a fluxului. Verificarea în browser a folosit date locale de test, iar după publicare au fost verificate datele proprietarului și refuzul accesului anonim.
