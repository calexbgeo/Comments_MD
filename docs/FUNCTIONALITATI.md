# RemarkMD — Funcționalități

Lista tuturor funcționalităților aplicației: ce s-a cerut, ce s-a implementat și ce a rămas de făcut.
Documentul se actualizează cu skill-ul **`/functionalitati`**, care citește conversațiile cu Claude
și adaugă aici cererile noi și ce s-a implementat (vezi [Cum se actualizează](#cum-se-actualizează)).

**Aplicația live:** https://remarkmd.vercel.app · **Repo:** https://github.com/calexbgeo/Comments_MD
**Ultima actualizare:** 2026-12-01

### Legendă

| Status | Înseamnă |
|---|---|
| ✅ Implementat | Gata, cu commit pe `main` și publicat pe Vercel |
| 🚧 În lucru | Început, dar nepublicat sau netestat complet |
| 📝 Cerut | Cerut, dar neînceput |
| 💡 Propus | Idee venită de la Claude, încă neaprobată |
| ❌ Renunțat | Cerut sau propus, apoi abandonat |

Fiecare funcționalitate are un ID stabil (`F-01`, `F-02`, …). ID-urile nu se refolosesc și nu se renumerotează.

---

## Sumar

| ID | Funcționalitate | Zonă | Status | Cerut | Commit |
|---|---|---|---|---|---|
| F-01 | Conectare la orice repo GitHub (Connect / Add Project) | Proiecte | ✅ | 2026-11-30 | 97f4274 |
| F-02 | Repo-uri private, după drepturile token-ului | Proiecte | ✅ | 2026-11-30 | 97f4274 |
| F-03 | Login cu token GitHub (PAT) | Autentificare | ✅ | 2026-11-30 | 97f4274 |
| F-04 | Login „Intră cu GitHub” (OAuth) | Autentificare | ✅ | 2026-11-30 | ec634d6 |
| F-05 | Alegerea repo-urilor din lista celor accesibile | Proiecte | ✅ | 2026-11-30 | ec634d6 |
| F-06 | Documentele afișate în structura de foldere | Proiecte | ✅ | 2026-11-30 | ec634d6 |
| F-07 | Comentariu pe textul selectat, salvat în Git cu nume, dată și oră | Comentarii | ✅ | 2026-11-30 | 97f4274 |
| F-08 | Reply la orice comentariu (și de la autor) | Comentarii | ✅ | 2026-11-30 | 97f4274 |
| F-09 | Resolve / Redeschide de către oricine | Comentarii | ✅ | 2026-11-30 | 97f4274 |
| F-10 | Panoul „Toate comentariile” (inclusiv cele vechi și rezolvate) | Comentarii | ✅ | 2026-11-30 | 97f4274 |
| F-11 | Editarea propriilor comentarii | Comentarii | ✅ | 2026-12-01 | e9f5bbc |
| F-12 | Ștergerea oricărui comentariu sau thread | Comentarii | ✅ | 2026-12-01 | e9f5bbc |
| F-13 | Ștergerea tuturor comentariilor (buton sus) | Comentarii | ✅ | 2026-12-01 | e9f5bbc |
| F-14 | Comentariu general când textul comentat a fost șters | Comentarii | ✅ | 2026-12-01 | e9f5bbc |
| F-15 | Butonul de comentariu vizibil, lângă ultima selecție | Comentarii | ✅ | 2026-12-01 | 3cdecf8, 121570e |
| F-16 | Căsuța de comentariu nou împinge celelalte comentarii | Comentarii | ✅ | 2026-12-01 | 121570e, fefbcd7, 8130e6f |
| F-17 | Comentariile nu ies din document la final de pagină | Comentarii | ✅ | 2026-12-01 | fefbcd7, 8130e6f |
| F-18 | Fără salt în sus la adăugarea unui comentariu | Comentarii | ✅ | 2026-11-30 | 03a2343 |
| F-19 | Editare manuală a documentului (scriere, ștergere) | Editare | ✅ | 2026-11-30 | 97f4274 |
| F-20 | Editor cu aspect de document (nu de cod) | Editare | ✅ | 2026-11-30 | 97f4274 |
| F-21 | Salvare fără comentarii | Editare | ✅ | 2026-11-30 | 97f4274 |
| F-22 | Fiecare salvare este un commit în GitHub | Versionare | ✅ | 2026-11-30 | 97f4274 |
| F-23 | Istoric versiuni, cu restaurare | Versionare | ✅ | 2026-11-30 | 97f4274 |
| F-24 | Mai mulți utilizatori simultan: Refresh și merge automat | Colaborare | ✅ | 2026-11-30 | 97f4274 |
| F-25 | Comentariile stocate în fișierul .md, documentate pentru agenți | Agenți AI | ✅ | 2026-11-30 | 97f4274 |
| F-26 | Regulile pentru agenți instalate automat la conectare | Agenți AI | ✅ | 2026-11-30 | 03a2343, f8528f1 |
| F-27 | Agenții adaugă comentarii, răspund și rezolvă direct în cod | Agenți AI | ✅ | 2026-11-30 | 4d09f53 |
| F-28 | Agenții scriu ca utilizatorul OAuth, cu eticheta AI | Agenți AI | ✅ | 2026-12-01 | e9f5bbc |
| F-29 | Pagina de start și numele RemarkMD | Interfață | ✅ | 2026-11-30 | 4d09f53, 233658c |
| F-30 | Logo: login, bara de sus, favicon | Interfață | ✅ | 2026-11-30 | bbb27dc, 456c17f |
| F-31 | Buton „înapoi sus” pe fiecare pagină | Interfață | ✅ | 2026-12-01 | e9f5bbc |
| F-32 | Imagini din repo afișate în document (și private) | Interfață | ✅ | 2026-11-30 | 97f4274 |
| F-33 | Deploy pe Vercel, folosibil de colegi | Infrastructură | ✅ | 2026-11-30 | 97f4274, cbfb5a2 |
| F-34 | README cu funcționalități și How to use it | Documentație | ✅ | 2026-11-30 | 03a2343 |
| F-35 | Documentul de funcționalități + skill-ul de actualizare | Documentație | ✅ | 2026-12-01 | 53e49fe |
| F-40 | Ordine stabilă a comentariilor, fără salturi când interacționezi | Comentarii | ✅ | 2026-12-01 | 8130e6f |
| F-41 | Iconițe flat, alb-negru și gri, în loc de emoji | Interfață | ✅ | 2026-12-01 | 59f3432 |
| F-42 | Link către RemarkMD Rules în metadatele comentariilor | Agenți AI | ✅ | 2026-12-01 | e9f5bbc |
| F-43 | Import din Google Docs / Word (.docx) cu comentarii, în folderul ales | Proiecte | ✅ | 2026-12-01 | d661266, f36a726 |
| F-44 | Rânduri noi (`<br>`) afișate în document | Interfață | ✅ | 2026-12-01 | f36a726 |
| F-45 | Ștergerea unui document .md | Proiecte | ✅ | 2026-12-01 | d1a8b6e |
| F-46 | Redenumirea sau mutarea unui document .md | Proiecte | ✅ | 2026-12-01 | d1a8b6e |
| F-36 | Recuperarea comentariilor șterse din istoric | Comentarii | 💡 | — | — |
| F-37 | Tabele vizuale în editor | Editare | 💡 | — | — |
| F-38 | Sincronizare în timp real (fără Refresh) | Colaborare | 💡 | — | — |
| F-39 | Lista de proiecte comună pentru toată echipa | Proiecte | 💡 | — | — |

---

## Proiecte și autentificare

### F-01 · Conectare la orice repo GitHub ✅
- **Cerut (2026-11-30):** „Aplicația trebuie să fie de sine stătătoare și apoi în ea să zici Connect/Add Project și să te poți conecta la un anumit Repo și să vezi MD-urile din acel Repo pe care să lași comments/editez/etc.”
- **Implementat:** pagina **Proiecte** cu *Connect / Add Project*. Se poate scrie `owner/repo`, se poate lipi linkul sau se poate alege un branch. Proiectele se țin în browser (`localStorage`), iar butonul **Deconectează** scoate repo-ul din listă. Lista de documente conține toate fișierele `.md` / `.markdown` din repo. Un document nou se creează cu titlu.
- **Commit:** 97f4274

### F-02 · Repo-uri private, după drepturile token-ului ✅
- **Cerut (2026-11-30):** „actualizează aplicația să meargă cu Repo-uri private în funcție de PAT adăugat”
- **Implementat:** aplicația vede exact ce vede token-ul. Repo-urile private au eticheta *privat* (cu lacăt), iar cele fără drept de scriere au banner-ul *Doar citire*. Când un token fine-grained nu poate scrie în repo-ul altui cont personal, apare un mesaj de eroare clar.
- **De știut:** token-urile fine-grained nu pot scrie în repo-urile altor conturi personale, unde ești doar colaborator. Acolo merge un token clasic (`repo` / `public_repo`) sau OAuth (F-04).
- **Commit:** 97f4274, 03a2343

### F-03 · Login cu token GitHub (PAT) ✅
- **Cerut (2026-11-30):** toți utilizatorii au cont GitHub.
- **Implementat:** token-ul se lipește în pagina de login. Rămâne doar în cookie-ul de sesiune criptat (iron-session) și nu e salvat nicăieri altundeva. Pe pagina de start, varianta cu token stă sub o bifă, ca alternativă la OAuth.
- **Commit:** 97f4274, 456c17f

### F-04 · Login „Intră cu GitHub” (OAuth) ✅
- **Cerut (2026-11-30):** „Hai să facem această implementare cu Intră cu GitHub ca fiecare să se autentifice așa și să nu-și mai facă token-uri.”
- **Implementat:** GitHub OAuth App cu scope-ul `repo read:user` (configurabil prin `GITHUB_OAUTH_SCOPE`). Funcționează și pe repo-urile colegilor unde ești colaborator. Configurarea se face prin `GITHUB_CLIENT_ID` și `GITHUB_CLIENT_SECRET` în Vercel. Callback-ul este pe domeniul `remarkmd.vercel.app`.
- **Commit:** ec634d6 (verificat live), cbfb5a2 (domeniul nou)

### F-05 · Alegerea repo-urilor din lista celor accesibile ✅
- **Cerut (2026-11-30):** „o modalitate în care utilizatorul să poată selecta Repo-urile pe care să le adauge bazându-se pe ce Repo-uri are access.”
- **Implementat:** lista cuprinde toate repo-urile la care ai acces: ale tale, cele unde ești colaborator și cele ale organizațiilor (maximum 1000). Ai căutare și filtru pe cont, plus etichetele *privat*, *doar citire* și *arhivat*. Repo-urile deja conectate apar cu „Conectat”. Varianta manuală (link sau alt branch) a rămas ca alternativă.
- **Commit:** ec634d6

### F-06 · Documentele afișate în structura de foldere ✅
- **Cerut (2026-11-30):** „când conectez un Repo vreau să-mi păstreze structura de foldere și să văd fișierele în folderele lor.”
- **Implementat:**
  - foldere care se deschid și se închid, cu numărul de documente din fiecare;
  - starea folderelor se ține minte pentru fiecare repo;
  - căutare, care deschide automat folderele cu rezultate;
  - butoanele *Extinde tot* și *Restrânge tot*;
  - butonul **+** pe fiecare folder, pentru un document nou acolo.
- **Commit:** ec634d6

### F-43 · Import din Google Docs / Word, cu comentarii ✅
- **Cerut (2026-12-01):** „Poți să explorezi dacă am avea cum să importăm documente din Google Docs împreună cu comentariile lui?” și apoi „Pune ca Import la nivel de proiect și să pot pune și folderul.”
- **Implementat:** pe pagina proiectului, cardul „Importă din Google Docs sau Word”. Alegi fișierul .docx (din Google Docs: File → Download → Microsoft Word), apoi folderul (unul existent sau unul nou) și numele fișierului. Vezi câte comentarii s-au găsit înainte de import. „Importă” face un commit și deschide documentul. Pe fiecare folder din listă, la hover, apare și o iconiță de import. Conversia rulează în browser (`src/lib/docx.ts`, fără dependențe): titluri, liste, bold/italic, linkuri și tabele devin Markdown. Fiecare comentariu devine un thread pe textul exact comentat, cu răspunsurile lui; comentariile rezolvate rămân rezolvate. După review-ul de cod (2026-12-01) s-au reparat: rândurile noi din paragraf și din celulele de tabel, paragrafele care încep cu „1. ” (fără backslash afișat), numerotarea scoasă în Word (nu mai devine listă), titlurile bold doar pe o parte, bold și italic lipite unul de altul, comentariile pe cuvinte cu `_`, comentariile care încep înaintea unui tabel sau se întind pe mai multe paragrafe ori celule (rămân ancorate), linkurile cu paranteze sau `|` în adresă, cratima neseparabilă și simbolurile din Word.
- **De știut:** cuprinsul se omite, iar imaginile nu se importă (apare „(imagine neimportată)”). Autorii importați apar ca `import:<nume>`, cu numele complet. Comentariile care încep la jumătatea unui cuvânt sunt extinse la cuvântul întreg. Importul direct din Google Drive (fără descărcarea .docx) nu e făcut: ar cere login Google. Simbolurile din fonturile Symbol / Wingdings se importă cu codul lor, nu cu glifa afișată în Word. Unde bold-ul sau italicul n-ar fi interpretat corect, importul pune între ele un `<span></span>` gol, invizibil în pagină.
- **Commit:** d661266 (PR #1), f36a726

### F-45 · Ștergerea unui document .md ✅
- **Cerut (2026-12-01):** „Fă-mi și o funcționalitate în care pot șterge un fișier MD.”
- **Implementat:** în lista de documente, la hover pe un fișier, apare un coș; în pagina documentului, butonul roșu „Șterge documentul”. Ambele cer confirmare. Ștergerea e un commit (`docs: delete <cale>`), așa că fișierul și comentariile lui rămân în istoricul Git. Din pagina documentului te întoarce la listă. Apare doar cu drept de scriere în repo.
- **De știut:** din pagina documentului, ștergerea e refuzată dacă altcineva a modificat fișierul între timp (ți se cere Refresh). Din listă se șterge versiunea curentă de pe GitHub.
- **Commit:** d1a8b6e

### F-46 · Redenumirea sau mutarea unui document .md ✅
- **Cerut (2026-12-01):** „Fă-mi și o funcționalitate de redenumire a documentelor MD.”
- **Implementat:** în lista de documente, la hover pe un fișier, iconița de redenumire; în pagina documentului, butonul „Redenumește”. Scrii numele nou, cu tot cu folderul dacă vrei să-l muți (`.md` se adaugă singur). E un singur commit (`docs: rename <vechi> to <nou>`), făcut cu Git Data API, așa că Git îl vede ca redenumire și istoricul continuă. Comentariile se mută odată cu fișierul. Din pagina documentului rămâi pe document, la adresa nouă.
- **De știut:** nu suprascrie un document existent. E refuzată dacă fișierul s-a schimbat între timp (din pagina documentului) sau dacă altcineva salvează în repo exact atunci (încerci din nou).
- **Commit:** d1a8b6e

---

## Comentarii

### F-07 · Comentariu pe textul selectat, salvat în Git ✅
- **Cerut (2026-11-30):** „Selectează o secțiune din text și apasă add Comment, iar comentariul apare în dreapta documentului. Scrie comentariul și dă Save. La Save se salvează comentariul pe Git împreună cu numele și data+ora.”
- **Implementat:** selectezi textul, apeși butonul de comentariu sau `Ctrl/Cmd+Alt+M`, scrii și dai **Save**. Comentariul apare în dreapta, aliniat cu textul, iar textul comentat e evidențiat. Se salvează printr-un commit `comment(login): …`, cu autorul (contul GitHub) și data+ora cu fusul orar. Blocurile de cod nu se pot comenta.
- **Commit:** 97f4274

### F-08 · Reply la orice comentariu ✅
- **Cerut (2026-11-30):** „La orice comentariu, un alt utilizator poate să adauge un alt comentariu” și „altcineva ar trebui să poată da reply la comentariu sau chiar și aceeași persoană.”
- **Implementat:** câmpul **Răspunde…** e mereu vizibil sub fiecare thread. Răspunsul se salvează cu **Save** sau `Ctrl/Cmd+Enter`.
- **Commit:** 97f4274

### F-09 · Resolve / Redeschide de către oricine ✅
- **Cerut (2026-11-30):** „Un comentariu poate să fie resolved de către oricine.”
- **Implementat:** butoanele **Resolve** și **Redeschide** salvează cine a rezolvat și când. Comentariile rezolvate se ascund, iar bifa **Arată rezolvate** le aduce înapoi.
- **Commit:** 97f4274

### F-10 · Panoul „Toate comentariile” ✅
- **Cerut (2026-11-30):** „ar trebui să pot vedea cumva și comentariile mai vechi pe fișier printr-un buton.”
- **Implementat:** butonul **Toate comentariile (N)** deschide un panou cu filtrele Deschise / Rezolvate / Toate. Pentru fiecare thread vezi primul comentariu, numărul de răspunsuri și ultimul autor. Un click te duce la textul comentat.
- **Commit:** 97f4274

### F-11 · Editarea propriilor comentarii ✅
- **Cerut (2026-12-01):** „Un utilizator ar trebui să poată să-și editeze propriile comentarii.”
- **Implementat:** numai autorul își poate edita comentariul, cu butonul de editare care apare la hover. Ora editării se salvează în `editedAt` și apare ca „editat” lângă comentariu.
- **De știut:** comentariile scrise de un agent în numele tău (eticheta AI) nu se pot edita, doar șterge.
- **Commit:** e9f5bbc

### F-12 · Ștergerea oricărui comentariu sau thread ✅
- **Cerut (2026-12-01):** „Oricine poate să șteargă un comentariu.”
- **Implementat:** oricine poate șterge un comentariu sau un thread întreg, cu confirmare. Ștergerea primului comentariu șterge tot thread-ul. Odată cu thread-ul se șterg și ancorele lui din text, iar textul rămâne neschimbat. Comentariile șterse rămân în istoricul Git.
- **De știut:** când doi oameni salvează în același timp, ștergerile și editările se păstrează la merge (nu reapar).
- **Commit:** e9f5bbc

### F-13 · Ștergerea tuturor comentariilor ✅
- **Cerut (2026-12-01):** „o funcționalitate sus cu care să poți șterge toate comentariile.”
- **Implementat:** un buton roșu în bara de sus a documentului, care cere confirmare și șterge toate comentariile și ancorele lor.
- **Commit:** e9f5bbc

### F-14 · Comentariu general când textul a fost șters ✅
- **Cerut (2026-12-01):** „Dacă adaug un comentariu și textul de sub el se șterge, comentariul fără tag ar trebui să se ducă sus ca un comment general.”
- **Implementat:** comentariile al căror text a dispărut apar sus, ca *comentarii generale*, cu citatul original tăiat. În panoul *Toate comentariile* sunt marcate „comentariu general (text șters)”.
- **Commit:** e9f5bbc

### F-15 · Butonul de comentariu vizibil, lângă ultima selecție ✅
- **Cerut (2026-12-01):** butonul *add comment* trebuie să fie vizibil și când în zonă există alte comentarii. Dacă selectezi alt text, butonul trebuie să apară la nivelul ultimei selecții.
- **Implementat:** butonul stă în marginea paginii, deasupra cardurilor de comentarii. Urmărește selecția prin `selectionchange`, nu doar la ridicarea mouse-ului.
- **Commit:** 3cdecf8, 121570e

### F-16 · Căsuța de comentariu nou împinge celelalte comentarii ✅
- **Cerut (2026-12-01):** căsuța de comentariu nou nu trebuie să apară sub alte comentarii, ci să le împingă. „Când adaugi mai multe comentarii ar trebui să le muți în jos, nu în sus.”
- **Implementat:** căsuța de comentariu nou își ia locul în ordinea documentului, iar cardurile de sub ea sunt împinse doar în jos. Așezarea se recalculează când un card își schimbă înălțimea (ResizeObserver). Dacă e în afara ecranului, căsuța e adusă în vizor. Comentariul salvat rămâne exact unde era căsuța. Regulile sunt detaliate la F-40.
- **Commit:** 121570e, fefbcd7, 8130e6f

### F-17 · Comentariile nu ies din document la final de pagină ✅
- **Cerut (2026-12-01):** „Ai grijă ca dacă sunt mai multe comentarii decât documentul, comentariile să nu dispară din view.”
- **Implementat:** cardurile nu mai sunt trase în sus la finalul documentului. Pagina se lungește cât e nevoie, ca toate comentariile să rămână vizibile.
- **Commit:** fefbcd7, 8130e6f

### F-18 · Fără salt în sus la adăugarea unui comentariu ✅
- **Cerut (2026-11-30):** „e un bug că dacă fișierul e mare, atunci când dau add Comments îmi sare din nou sus.”
- **Implementat:** câmpul de text primește focus abia după ce cardul e poziționat, cu `preventScroll`.
- **Commit:** 03a2343

### F-40 · Ordine stabilă a comentariilor, fără salturi ✅
- **Cerut (2026-12-01):** „Gândește mai multe scenarii: 2 comentarii pe aceeași linie, alt comentariu pe linia următoare. Odată ce ai ordonat comentariile în dreapta, în momentul în care dau să interacționez cu el (edit, respond, resolve) n-ar trebui să-mi sară peste alt comentariu.”
- **Implementat:** regulile sunt în `src/lib/layout.ts`.
  - Ordinea e fixă: întâi comentariile generale, apoi cele de pe text, în ordinea textului. Comentariile de pe aceeași linie păstrează ordinea din text.
  - Fiecare card stă lângă textul lui sau imediat sub cardul anterior. Cardurile sunt împinse doar în jos, iar un card care crește mută doar cardurile de sub el.
  - Cardul activ nu mai e fixat lângă text, așa că nu mai sare peste alte carduri cât citești, răspunzi sau editezi.
  - Pe ecrane înguste, cardurile apar ca listă, în aceeași ordine.
  - Scenariile au teste în `scripts/selftest.ts`.
- **Commit:** 8130e6f

---

## Editare

### F-19 · Editare manuală a documentului ✅
- **Cerut (2026-11-30):** „interpretorul de MD ar trebui să-ți dea posibilitatea să editezi de mână, să ștergi texte din MD.” și „Toate modificările pe document sunt salvate în MD.”
- **Implementat:** **Editează** → **Salvează** / **Renunță**. Fișierul se schimbă doar unde ai editat. Ancorele comentariilor sunt protejate (se mută sau se șterg ca un singur bloc), așa că comentariile rămân legate de text.
- **Commit:** 97f4274

### F-20 · Editor cu aspect de document ✅
- **Cerut (2026-11-30):** „când editez MD-ul ar trebui să se păstreze vizualizarea frumoasă, fără să arate a cod. Să se păstreze formatul de Doc.”
- **Implementat:** editor CodeMirror cu *live preview*. Titlurile, bold-ul, listele, citatele, linkurile și task-urile arată ca în document, iar simbolurile Markdown apar doar pe rândul pe care editezi. Bara de formatare are B, I, S, H1–H3, liste, task, citat, link și cod. Scurtături: `Ctrl/Cmd+B`, `Ctrl/Cmd+I`, `Ctrl/Cmd+K`. Comutatorul **Markdown** arată sursa brută.
- **Commit:** 97f4274

### F-21 · Salvare fără comentarii ✅
- **Cerut (2026-11-30):** „Se poate și salva MD-ul fără niciun comentariu. Lucru care ar șterge comentariile.”
- **Implementat:** butonul **Salvează fără comentarii** din modul editare. Commit-ul este `clean(...)`.
- **Commit:** 97f4274

---

## Versionare și colaborare

### F-22 · Fiecare salvare este un commit ✅
- **Cerut (2026-11-30):** „Toate fișierele MD trebuie să ajungă mereu merguite pe GitHub ca sursă de adevăr.”
- **Implementat:** fiecare acțiune face un commit direct în branch. Mesajele commit-urilor sunt `comment` / `reply` / `resolve` / `reopen` / `edit` / `clean` / `restore` / `delete`, cu login-ul celui care a făcut acțiunea.
- **Commit:** 97f4274

### F-23 · Istoric versiuni, cu restaurare ✅
- **Cerut (2026-11-30):** „să existe o versionare a documentelor.”
- **Implementat:** **Istoric versiuni** arată fiecare versiune a documentului cu comentariile din acel moment. Orice versiune se poate restaura.
- **Commit:** 97f4274

### F-24 · Mai mulți utilizatori simultan ✅
- **Cerut (2026-11-30):** „Mai mulți utilizatori pot lucra pe același document în același timp și de fiecare dată când se deschide documentul sau se apasă un buton de refresh se trag și noile comentarii.”
- **Implementat:** comentariile noi se aduc la deschidere, la **Refresh** și când revii în tab. Când doi oameni salvează în același timp, aplicația face un merge în 3 direcții: textul se combină pe linii, iar comentariile, editările și ștergerile se combină pe ID. Dacă ați modificat aceleași rânduri, ești anunțat.
- **Commit:** 97f4274, e9f5bbc

---

## Agenți AI

### F-25 · Comentariile stocate în fișier, documentate pentru agenți ✅
- **Cerut (2026-11-30):** „E important ca Claude sau orice alt agent să știe să interpreteze aceste comentarii împreună cu MD-ul, deci ar trebui să existe niște reguli de citire ca să ignore lucruri de sistem.”
- **Implementat:** comentariile stau în fișier ca ancore invizibile (`<span data-mdc>`) plus un bloc JSON `<!-- mdc:comments v1 -->` la final. Nu se văd la randare, nici pe GitHub. Specificația este în [`docs/FORMAT.md`](FORMAT.md).
- **Commit:** 97f4274

### F-26 · Regulile pentru agenți instalate la conectare ✅
- **Cerut (2026-11-30):** „când conectez un Repo e important să adăugăm un fișier .MD ca rules pentru comments, ca alți agenți să știe cum să interpreteze comentariile.”
- **Implementat:** la conectare se creează `REMARKMD_RULES.md` și se adaugă o referință în `AGENTS.md` și `CLAUDE.md`. Repo-urile fără reguli primesc banner-ul *Adaugă regulile*, iar cele cu reguli vechi primesc butonul *Actualizează regulile*. Butonul migrează și fișierul vechi `MD_COMMENTS_RULES.md`.
- **Commit:** 03a2343, 4d09f53, f8528f1

### F-27 · Agenții adaugă comentarii, răspund și rezolvă ✅
- **Cerut (2026-11-30):** agenții trebuie să poată adăuga comentarii (cu tag de agent), să rezolve comentarii și să dea reply, „direct prin cod atunci când agenții au acces la codul din repo.”
- **Implementat:** regulile explică pas cu pas cum se adaugă un thread nou, un reply sau un resolve direct în fișier, urmat de commit. Pagina de start are o secțiune *Ce pot face agenții AI*.
- **Commit:** 4d09f53, 233658c

### F-28 · Agenții scriu ca utilizatorul OAuth, cu eticheta AI ✅
- **Cerut (2026-12-01):** „Atunci când un agent scrie un comentariu în document folosește numele utilizatorului cu care OAuth l-ai folosit și doar tag-ul de AI.”
- **Implementat:** agentul scrie cu login-ul GitHub al omului pentru care lucrează și cu `"ai": true`. La resolve folosește `resolvedByAi`. În aplicație apare eticheta **AI**. Formatul vechi `agent:<nume>` e încă recunoscut. Regulile sunt acum la versiunea v4.
- **Commit:** e9f5bbc

### F-42 · Link către RemarkMD Rules în metadatele comentariilor ✅
- **Cerut (2026-12-01):** „Atunci când adaugi comentarii pe document, ar trebui undeva jos în metadate să adaugi și link către RemarkMD Rules.”
- **Implementat:** blocul `<!-- mdc:comments v1 -->` de la finalul fiecărui fișier comentat are o linie către `REMARKMD_RULES.md` din repo și către copia publică https://github.com/calexbgeo/Comments_MD/blob/main/REMARKMD_RULES.md. Copia publică se regenerează cu `node scripts/write-rules.ts`, iar selftest-ul verifică că e la zi.
- **De știut:** fișierele existente primesc linia la următoarea salvare din aplicație.
- **Commit:** e9f5bbc

---

## Interfață

### F-29 · Pagina de start și numele RemarkMD ✅
- **Cerut (2026-11-30):** „Fă-mi o pagină de Start a aplicației, ceva simplu, și dă-mi un nume sugestiv”, legat de review, comentarii și colaborare pe Markdown.
- **Implementat:** aplicația s-a redenumit din *Comments MD* în **RemarkMD**. Pagina de start (pentru cine nu e logat) are trei puncte cheie, login-ul și secțiunea despre agenți AI.
- **Commit:** 4d09f53, 233658c

### F-30 · Logo ✅
- **Cerut (2026-11-30):** logo alb-negru, cu nuanțe de gri, în stil schiță/creion. Să apară mare pe mijloc la login, în colțul din dreapta sus și ca iconiță în browser.
- **Implementat:** logo-ul generat cu ChatGPT (foaie, „R”, bulă de comentariu și o linie galbenă de evidențiere). Apare mare, centrat, pe pagina de start, deasupra login-ului, și mic în bara de sus, lângă numele RemarkMD. În tab-ul browserului și ca iconiță pe iPhone apare o variantă doar cu „R”-ul și linia galbenă (`favicon.ico`, `icon.png`, `apple-icon.png`).
- **De știut:** în bara de sus, logo-ul e în stânga, lângă nume, nu în colțul din dreapta. Logo-ul final păstrează un accent galben, deși cererea inițială era doar alb-negru și gri.
- **Commit:** bbb27dc, 456c17f

### F-31 · Buton „înapoi sus” ✅
- **Cerut (2026-12-01):** „adaugă un buton pe pagină să te ducă în topul paginii.”
- **Implementat:** un buton plutitor, pe fiecare pagină, care apare după ce ai derulat.
- **Commit:** e9f5bbc

### F-41 · Iconițe flat, alb-negru și gri ✅
- **Cerut (2026-12-01):** „Vreau să folosim iconițe flat și care sunt alb-negru și poate nuanțe de gri.”
- **Implementat:** un set de iconițe SVG proprii (`src/components/Icon.tsx`), gri în mod implicit, în loc de emoji. Sunt folosite peste tot: butoane, arborele de fișiere, lista de proiecte, bara editorului, butonul „înapoi sus” și pagina de start. Iconițele preiau culoarea textului (`currentColor`), se fac negre la hover și albe pe butoanele principale.
- **De știut:** au rămas colorate butoanele principale (albastre), bifa „Rezolvat” (verde), butonul „Șterge toate comentariile” (roșu) și eticheta AI (mov).
- **Commit:** 59f3432

### F-44 · Rânduri noi (`<br>`) afișate în document ✅
- **Implementat (din review-ul importului .docx):** un `<br>` scris în Markdown se afișează ca rând nou, în orice document, inclusiv într-o celulă de tabel. Înainte era eliminat, ca orice alt HTML, iar cuvintele de pe cele două rânduri se lipeau. Restul HTML-ului din documente e eliminat în continuare.
- **Commit:** f36a726

### F-32 · Imagini din repo afișate în document ✅
- **Implementat (fără cerere explicită):** imaginile din repo, inclusiv cele din repo-uri private, trec printr-un proxy (`/api/raw`). SVG-urile sunt excluse, din motive de securitate.
- **Commit:** 97f4274

---

## Infrastructură și documentație

### F-33 · Deploy pe Vercel ✅
- **Cerut (2026-11-30):** „Cum deployem acum aplicația astfel încât să meargă și la colegii mei?”
- **Implementat:** aplicația e pe Vercel, în echipa CRIJMANII (proiectul `comments-md`). Orice push pe `main` face deploy automat. Domeniul este `remarkmd.vercel.app`, iar `comments-md.vercel.app` redirecționează permanent (308) către el.
- **Commit:** 97f4274, cbfb5a2

### F-34 · README ✅
- **Cerut (2026-11-30):** „un Readme în care să pui Funcționalitățile pe care le are + un How To use it.”
- **Implementat:** [`README.md`](../README.md), în română: funcționalități, How to use it, instalare locală, variabile de mediu, deploy, teste, structura codului și limitări.
- **Commit:** 03a2343

### F-35 · Documentul de funcționalități + skill-ul de actualizare ✅
- **Cerut (2026-12-01):** „un Document MD în care să ținem toate funcționalitățile aplicației pe care le facem. Apoi fă un skill care să extragă din conversație funcționalitățile implementate și cerute și să actualizăm documentul.”
- **Implementat:** documentul de față și skill-ul `/functionalitati` din `.claude/skills/functionalitati/`.
- **Commit:** 53e49fe

---

## Idei și backlog

### F-36 · Recuperarea comentariilor șterse din istoric 💡
Comentariile șterse sau curățate să poată fi aduse înapoi din versiunile anterioare.

### F-37 · Tabele vizuale în editor 💡
Acum tabelele apar ca text Markdown în modul editare; ar putea fi afișate și editate ca tabele.

### F-38 · Sincronizare în timp real 💡
Comentariile noi să apară fără Refresh, de exemplu prin polling periodic sau webhook-uri GitHub.

### F-39 · Lista de proiecte comună pentru echipă 💡
Acum fiecare utilizator își conectează singur repo-urile, iar lista e salvată în browser.

---

## Jurnal cereri

Cererile, în ordine cronologică, cu funcționalitățile la care au dus.

| Data | Cerere (pe scurt) | Funcționalități |
|---|---|---|
| 2026-11-30 | Aplicație de comentarii pe fișiere MD, ca Google Docs, cu GitHub ca sursă de adevăr (cerințele 1–8) | F-07…F-10, F-19, F-21…F-25 |
| 2026-11-30 | Mai multe repo-uri, Connect / Add Project | F-01 |
| 2026-11-30 | Repo-uri private după PAT | F-02, F-03 |
| 2026-11-30 | Comentarii vechi printr-un buton; reply de la oricine | F-08, F-10 |
| 2026-11-30 | Editare cu aspect de document | F-20 |
| 2026-11-30 | Bug: salt în sus la add comment; reguli pentru agenți la conectare | F-18, F-26 |
| 2026-11-30 | README; deploy pentru colegi | F-33, F-34 |
| 2026-11-30 | Login cu GitHub (OAuth) | F-04 |
| 2026-11-30 | Alegere din repo-urile accesibile; structură de foldere | F-05, F-06 |
| 2026-11-30 | Pagină de start și nume nou (RemarkMD) | F-29 |
| 2026-11-30 | Agenții adaugă, răspund și rezolvă comentarii | F-27 |
| 2026-11-30 | Logo alb-negru în login, colț și browser | F-30 |
| 2026-11-30 | Favicon doar cu „R”; login mutat sub logo, cu token-ul sub o bifă | F-30, F-03 |
| 2026-11-30 | Fișierul de reguli încă se numea „MD Comments” | F-26 |
| 2026-12-01 | Editare și ștergere comentarii, ștergere totală, comentarii generale, nume OAuth + AI, buton sus | F-11…F-14, F-28, F-31 |
| 2026-12-01 | Link către RemarkMD Rules în metadatele de la finalul documentului | F-42 |
| 2026-12-01 | Butonul de comentariu vizibil, lângă ultima selecție | F-15 |
| 2026-12-01 | Căsuța nouă împinge comentariile; nu ies din document | F-16, F-17 |
| 2026-12-01 | Document de funcționalități + skill de actualizare | F-35 |
| 2026-12-01 | Iconițe flat alb-negru / gri, cu deploy | F-41 |
| 2026-12-01 | Scenarii pentru ordinea comentariilor: aceeași linie, linii vecine, fără salturi la interacțiune | F-16, F-17, F-40 |
| 2026-12-01 | Import din Google Docs cu comentarii: explorare, apoi conversia documentului „Propunere implementare V1.1” | F-43 |
| 2026-12-01 | Import la nivel de proiect, cu alegerea folderului | F-43 |
| 2026-12-01 | Reparația celor 10 probleme găsite la review-ul importului .docx, pe `main` | F-43, F-44 |
| 2026-12-01 | Ștergerea unui fișier MD | F-45 |
| 2026-12-01 | Redenumirea documentelor MD | F-46 |

---

## Cum se actualizează

În Claude Code, din folderul proiectului, scrie:

```
/functionalitati
```

Skill-ul:
1. citește mesajele tale din conversația curentă și din conversațiile anterioare despre RemarkMD;
2. le compară cu `git log` și cu codul, ca să vadă ce s-a implementat efectiv;
3. adaugă funcționalitățile noi (ID următor), schimbă statusurile, completează commit-urile și jurnalul de cereri;
4. îți arată ce a schimbat. Commit-ul îl face doar dacă îi ceri.

Poți adăuga și detalii, de exemplu: `/functionalitati adaugă că exportul PDF e cerut de echipa X` sau `/functionalitati doar din ultima zi`.
