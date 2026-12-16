# Un strop de magie · iOS

Prototip nativ în SwiftUI pentru iPhone, cu interfață în română. Include familia indicată de Andreea, cartea **Middle England – Jonathan Coe** pe lista ei și ideile demonstrative din prototipul existent.

## Actualizare pentru eroarea MagieCore

Ținta iOS compilează direct fișierele din `Sources/MagieCore`; nu mai importă și nu mai leagă un modul separat MagieCore. `FamilySeed.json` este inclus în Copy Bundle Resources al aplicației. Pachetul Swift rămâne disponibil separat pentru testele modelului, cu resursele sale proprii.

Pentru această actualizare, închide proiectul vechi, dezarhivează în alt folder și deschide `UnStropDeMagie.xcodeproj` din noul folder. Selectează UnStropDeMagie și un simulator iPhone, apoi Run. Datele locale ale aplicației păstrează aceeași schemă și același bundle identifier.

## Deschide aplicația

1. Dezarhivează proiectul pe un **Mac cu Xcode 15 sau mai nou**.
2. Deschide **UnStropDeMagie.xcodeproj**, nu doar Package.swift.
3. Alege schema **UnStropDeMagie** și un simulator iPhone cu **iOS 17 sau mai nou**.
4. Apasă **Run (⌘R)**. Simulatorul nu necesită configurarea unei echipe de semnare.

Pentru un iPhone fizic, alege contul tău la **Signing & Capabilities → Team**, apoi dispozitivul. Identificatorul inițial este `ro.andreeapopescu.unstropdemagie`; schimbă-l dacă este necesar pentru contul tău.

În Xcode, `RootView.swift` și `GiftEditorView.swift` includ și **SwiftUI Previews**. Deschide Canvas cu **⌥⌘↩**, apoi Resume. Aplicația se construiește fără dependențe Swift Package. Nu sunt necesare chei API.

## Ce poți testa

- **Lista mea:** cadouri active/arhivate, căutare, sortare, editare și adăugare.
- **Familia:** selectarea directă a listei unui membru; filtrul „Doar disponibile”; adăugarea unui profil local.
- **Rezervări:** ocazie, „Am cumpărat”, revenire la necumpărat și anulare cu confirmare.
- **Adaugă cadou:** lipești linkul; titlul și imaginea sunt preluate prin Apple Link Presentation. Câmpurile rămân editabile; există selecție de fotografii și completare manuală.
- **Profil:** zi și lună de naștere opționale, schimbarea perspectivei de test, import/export JSON.
- Componente iOS standard: `TabView`, `NavigationStack`, căutare, meniuri, formulare, sheets, share sheet și photo picker. Layoutul folosește safe areas, fonturi de sistem, Dynamic Type și culori semantice pentru Light/Dark Mode.

Interfața nu include sloganurile eliminate, hero decorativ sau butonul „Vezi familia”. Navigarea de jos păstrează cele patru secțiuni principale: Lista mea, Familia, Rezervări și Secret Santa.

Cadourile sunt afișate ca rânduri compacte pe o singură coloană: miniatura produsului în stânga, iar în dreapta avatarul și numele membrului, magazinul, titlul cadoului, prețul și acțiunea „Modifică” / „Rezervă”. Când nu există o fotografie validă, apare un placeholder neutru „Fără imagine”. Coperta reală a cărții Middle England este inclusă. Rândurile au aceeași înălțime pentru aceeași dimensiune de text și se adaptează la Dynamic Type. Butonul „Adaugă” include text și icon.

## Date și limitele prototipului

Datele se salvează **local pe acest iPhone**, într-un fișier JSON scris atomic în Application Support. Nu există încă autentificare, sincronizare între telefoane sau invitații reale. Schimbarea profilului este o unealtă de testare, nu o autentificare.

Destinatarul nu vede statusul rezervărilor propriilor cadouri în interfață sau în filtrul de disponibilitate. Toate datele demonstrative există însă pe același dispozitiv și pot fi exportate. **Aceasta nu reprezintă o barieră de securitate pentru o versiune publicată.**

Prototipul web existent nu a fost modificat. Datele din browser nu se transferă automat în aplicația nativă. Sunt incluse cele 12 persoane specificate; profilurile suplimentare, precum Ema, pot fi importate:

1. Deschide prototipul web în browserul în care ai datele salvate.
2. Un dezvoltator poate executa `Tools/export-web-data.js` în consola acelui tab pentru a descărca datele locale.
3. Transferă fișierul JSON pe iPhone, apoi deschide **Profil → Importă date**.

Importul acceptă schema v3 a prototipului și păstrează profilurile personalizate, notițele, imaginile și rezervările. Confirmarea importului înlocuiește datele locale și păstrează copia anterioară în `family.previous.json`. Datele invalide sunt respinse; un fișier deteriorat la pornire nu este suprascris automat.

Importul de linkuri depinde de metadatele oferite de magazin și de conexiune. Prețul se completează manual. Pentru linkul Libris indicat există și o variantă locală de rezervă cu titlu și copertă, fără a inventa un preț.

## Verificare

Pentru actualizarea XcodeFix au fost verificate structura proiectului, toate referințele din schemă, includerea celor 17 fișiere Swift în ținta iOS și copierea celor 3 resurse (inclusiv FamilySeed.json). Nu mai există dependențe Swift Package în ținta aplicației. Cele 20 de fișiere Swift, inclusiv manifestul și testele, au trecut verificarea de sintaxă. Arhiva a fost verificată și nu include module compilate sau directoare de build.

Într-o versiune anterioară au trecut 17 teste unitare ale modelului cu Swift 6.0.3 în modul Swift 5. Acest rezultat este istoric; testele Swift nu au fost rerulate pentru această actualizare. Testele Secret Santa sunt incluse pentru rulare pe Mac.

**Buildul SwiftUI cu SDK iOS, simulatorul, testarea pe iPhone și semnarea nu au putut fi executate în mediul Linux în care a fost pregătit proiectul.** Arhiva nu conține un IPA semnat și aplicația nu este publicată în App Store.

Pe Mac:

```bash
bash Tools/verify-on-mac.sh
```

Scriptul rulează testele modelului separat și construiește aplicația pentru simulator într-un director nou de compilare. Verifică apoi manual:

1. Lipește linkul Libris într-un cadou nou: titlul și coperta trebuie să apară; dacă îl salvezi pe lista Andreei, actualizează intrarea existentă.
2. Testează completarea manuală fără conexiune și schimbarea imaginii prin Photos.
3. Ca Andreea, rezervă un cadou liber pentru Aris. Marchează-l cumpărat și anulează rezervarea.
4. Schimbă profilul pe destinatar: rezervarea nu apare pe lista proprie și nu este dezvăluită de filtrul „Doar disponibile”.
5. Testează tastatura, anularea modificărilor, text foarte mare, VoiceOver, Dark Mode, iPhone mic și landscape.
6. Adaugă un profil nou, exportă datele și reimportă-le; verifică păstrarea datelor.

## Înainte de TestFlight / App Store

1. **Conectează un backend comun și autentificare reală.** Fiecare utilizator trebuie asociat unui membru al familiei; adulții pot administra separat profilurile copiilor. Elimină selectorul de profil de test din buildul de producție.
2. **Aplică permisiunile în backend.** Un membru editează numai listele autorizate. Rezervările proprii sunt vizibile cumpărătorului; destinatarul nu poate citi rezervările cadourilor sale prin API. Ceilalți membri primesc doar disponibilitatea, fără identitatea cumpărătorului.
3. **Rezervă atomic.** O constrângere unică pentru rezervarea activă a unui cadou și o tranzacție previn rezervarea simultană de pe două telefoane. Verificarea exclusiv în interfață nu este suficientă.
4. Configurează bundle ID, echipa Apple Developer, versiunea și semnarea; creează înregistrarea aplicației în App Store Connect. Distribuie mai întâi prin TestFlight.
5. Revizuiește politica de confidențialitate, declarațiile App Privacy, manifestul de confidențialitate și capturile de ecran în funcție de backendul și serviciile finale. Manifestul inclus descrie doar acest prototip local, fără analytics sau tracking.

Nu stoca rezervări secrete în înregistrări CloudKit accesibile și destinatarului printr-un share comun. Backendul ales trebuie să poată impune separarea la citire, nu doar să ascundă elemente vizuale.

## Structură

| Folder | Conținut |
| --- | --- |
| `UnStropDeMagie/Views` | Ecranele SwiftUI și componentele native |
| `UnStropDeMagie/Services` | Salvare locală, documente JSON, Link Presentation |
| `UnStropDeMagie/Assets.xcassets` | Icon, culori și imaginile cadourilor |
| `Sources/MagieCore` | Model și reguli compilate direct în aplicație; pachet separat pentru teste |
| `Tests/MagieCoreTests` | Testele unitare ale regulilor |
| `Tools` | Verificare pe Mac și export opțional din prototipul web |

## Referințe

- [Apple: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- [Apple: Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)
- [Apple: LPMetadataProvider](https://developer.apple.com/documentation/linkpresentation/lpmetadataprovider)
- [Apple: Preparing your app for distribution](https://developer.apple.com/documentation/xcode/preparing-your-app-for-distribution)

Coperta cărții este păstrată pentru referința de produs din [Libris](https://www.libris.ro/carte/middle-england-jonathan-coe/21597967). Ideile demonstrative care au doar linkuri către categorii sau căutări folosesc placeholder, până la adăugarea fotografiei produsului concret. Ideile demonstrative nu sunt produse comandate.

## Secret Santa

Al patrulea tab permite crearea unui grup cu minimum 3 membri, dată și buget opțional. Organizatorul extrage o singură dată. Fiecare participant oferă și primește un cadou și nu se poate extrage pe sine. Numele rămâne ascuns până la acțiunea Dezvăluie numele; apoi se poate deschide lista de dorințe. Grupurile și extragerea sunt salvate în același fișier local, compatibil cu datele existente.

Acesta este un flux local de test: profilul poate fi schimbat din Profil. Pentru utilizarea reală în familie, accesul privat la rezultate și invitațiile au nevoie de conturi autentificate și un server comun. Nu se trimit invitații și nu se expun toate perechile în interfață.
