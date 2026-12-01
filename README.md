# RemarkMD

**Colaborare pe documente Markdown, gândită pentru oameni și agenți AI.**
Lași comentarii pe fișiere `.md` ca în Google Docs, iar totul ajunge în GitHub,
care rămâne singura sursă de adevăr. Agenții AI (Claude sau alții) pot citi
comentariile, răspunde la ele și le pot rezolva direct în fișiere.

---

## Funcționalități

### Proiecte (repo-uri GitHub)
- **Connect / Add Project**: conectezi orice repo GitHub la care ai acces, scriind `owner/repo` sau lipind linkul. Poți alege și un branch.
- **Repo-uri publice și private**: aplicația vede exact ce permite token-ul tău.
- **Regulile pentru agenți se instalează automat** la conectare. Se creează `REMARKMD_RULES.md` și se adaugă o referință în `AGENTS.md` și `CLAUDE.md`, ca orice agent care lucrează în repo să știe cum să interpreteze comentariile.
- **Lista documentelor**: toate fișierele `.md` din repo. Poți crea și un document nou.

### Comentarii ca în Google Docs
- **Adaugi un comentariu**: selectezi text, apeși 💬 (sau `Ctrl/Cmd+Alt+M`), scrii și dai **Save**.
- Comentariul apare **în dreapta**, aliniat cu textul, iar textul comentat e evidențiat cu galben.
- **Reply**: oricine, inclusiv autorul, poate răspunde la orice comentariu.
- **Resolve / Redeschide**: oricine poate marca un thread ca rezolvat sau îl poate redeschide.
- **Editează**: îți poți edita propriile comentarii (✎); apar cu mențiunea „editat”.
- **Șterge**: oricine poate șterge un comentariu (🗑). Ștergerea primului comentariu șterge tot thread-ul. Butonul **🗑 Șterge toate comentariile** din bara de sus golește documentul de comentarii.
- **Comentarii generale**: dacă textul comentat e șters, comentariul urcă sus în coloana din dreapta, ca un comentariu general.
- **Toate comentariile**: un panou cu toate thread-urile, filtrate pe Deschise sau Rezolvate. Click pe unul te duce la textul comentat.
- Fiecare comentariu păstrează **autorul** (contul GitHub) și **data + ora**.

### Editare
- **Editor cu aspect de document**: titluri, bold, liste, citate și linkuri arată ca în document. Simbolurile Markdown apar doar pe rândul pe care editezi.
- **Bară de formatare**: B, I, S, H1–H3, liste, task-uri, citat, link, cod. Scurtături: `Ctrl/Cmd+B`, `I`, `K`.
- **Mod Markdown**: comutator pentru sursa brută.
- **Salvează fără comentarii**: salvează documentul curat, fără niciun comentariu.
- Fișierul se schimbă doar acolo unde ai editat, fără reformatare. Comentariile rămân legate de textul lor.

### Versionare și lucru în echipă
- **Fiecare salvare este un commit** în GitHub, cu numele tău: comentariu, reply, resolve sau editare.
- **Istoric versiuni**: vezi orice versiune anterioară a documentului, cu comentariile din acel moment, și o poți restaura.
- **Mai mulți utilizatori simultan**: comentariile noi se aduc la deschiderea documentului, la ↻ Refresh și când revii în tab.
- **Salvări în paralel**: dacă altcineva a salvat între timp, aplicația combină automat modificările. Dacă ați modificat aceleași rânduri, ești anunțat.

### Pentru agenți AI
- Comentariile stau **în același fișier `.md`**: ancore invizibile în text și un bloc JSON la final, invizibil la randare, inclusiv pe GitHub.
- Agenții care au acces la codul din repo lucrează **direct în fișiere**: **adaugă comentarii noi**, **răspund** și **rezolvă** thread-uri, apoi fac commit.
- Agentul scrie în numele utilizatorului GitHub pentru care lucrează (contul cu care te conectezi în RemarkMD), iar în aplicație apare cu numele acestuia și eticheta **AI**.
- Formatul e documentat în [`docs/FORMAT.md`](docs/FORMAT.md) și în `REMARKMD_RULES.md`, care se adaugă în fiecare repo conectat. Dacă un repo are regulile dintr-o versiune mai veche, aplicația oferă butonul **Actualizează regulile**.

---

## How to use it

### 1. Intră în aplicație
Ai nevoie de un **token GitHub (Personal Access Token)**:

| Situație | Ce token creezi |
|---|---|
| Lucrezi pe repo-urile tale sau ale unor colegi | **Token clasic**: GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)**. Bifezi `repo` (publice + private) sau doar `public_repo` |
| Vrei acces doar la câteva repo-uri ale tale sau ale unei organizații | **Token fine-grained** cu *Contents: Read and write* pe repo-urile alese |

> Token-urile fine-grained **nu pot scrie** în repo-urile altor conturi personale, unde ești doar colaborator. Acolo folosește un token clasic.

Lipești token-ul în pagina de login și apeși **Intră**. Dacă e configurat, poți folosi direct **Intră cu GitHub**.

### 2. Conectează un proiect
1. Pe pagina **Proiecte**, la *Connect / Add Project*, scrie `owner/repo` sau lipește linkul repo-ului.
2. Lasă bifată opțiunea *Adaugă în repo regulile pentru agenți AI*.
3. Apasă **Conectează**, apoi deschide proiectul.

### 3. Comentează
1. Deschide un document `.md` din listă.
2. Selectează textul, apasă **💬** din dreapta, scrie comentariul și apasă **Save**.
3. Ca să răspunzi, scrie în câmpul **Răspunde…** de sub comentariu și apasă **Save** (sau `Ctrl/Cmd+Enter`).
4. Apasă **✓ Resolve** când discuția e închisă. Bifează **Arată rezolvate** sau deschide **💬 Toate comentariile** ca să le vezi din nou.

### 4. Editează
1. Apasă **✎ Editează** și scrie direct în document. Folosește bara de formatare pentru stiluri.
2. Apasă **Salvează**, sau **Salvează fără comentarii** dacă vrei documentul curat.

### 5. Vezi versiunile
Apasă **🕘 Istoric versiuni**, alege o versiune ca s-o vezi și, dacă vrei, apasă **Restaurează**.

### 6. Lucrează cu agenți AI
Cere-i agentului (de exemplu Claude Code) să lucreze pe repo: *„Citește comentariile deschise din docs/plan.md și rezolvă-le”*.
Agentul găsește regulile în `REMARKMD_RULES.md`, răspunde în thread în numele tău, cu eticheta **AI**, și marchează ce a rezolvat.
Poate și să lase comentarii noi, de exemplu: *„Fă review la docs/plan.md și lasă comentarii unde vezi probleme”*.
Apasă **↻ Refresh** în aplicație ca să-i vezi răspunsurile.

---

## Instalare locală (pentru dezvoltatori)

Ai nevoie de Node.js 20+.

```bash
npm install
cp .env.example .env.local   # completează SESSION_SECRET: openssl rand -hex 32
npm run dev                  # http://localhost:3000
```

### Variabile de mediu

| Variabilă | Obligatorie | Rol |
|---|---|---|
| `SESSION_SECRET` | Da | Cheia pentru cookie-ul de sesiune criptat (min. 32 caractere) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Nu | Activează butonul **Intră cu GitHub** (OAuth App) |
| `GITHUB_OAUTH_SCOPE` | Nu | Implicit `repo read:user`; `public_repo read:user` = doar repo-uri publice |

**OAuth App** (opțional): GitHub → Settings → Developer settings → OAuth Apps → New.
Callback URL: `https://<domeniul-tău>/api/auth/callback` (local: `http://localhost:3000/api/auth/callback`).

### Deploy (Vercel)
1. Importă repo-ul în Vercel (New Project → Import Git Repository). Framework-ul e detectat automat (Next.js).
2. Setează variabilele de mediu de mai sus. `SESSION_SECRET` trebuie să fie nou și secret.
3. Deploy. Opțional, creează un OAuth App cu domeniul Vercel ca să ai butonul **Intră cu GitHub**.

### Teste

```bash
node scripts/selftest.ts      # formatul comentariilor și merge-ul
npx tsc --noEmit && npm run lint
```

### Structura codului
- `src/lib/mdc.ts`: formatul comentariilor (citire, scriere, ancore, merge în 3 direcții)
- `src/lib/render.ts`: Markdown → pagină, plus maparea selecției la poziția din fișier
- `src/lib/livePreview.ts`: editorul cu aspect de document
- `src/lib/rules.ts`: regulile pentru agenți instalate în repo-uri
- `src/components/DocView.tsx`: pagina documentului (comentarii, editare, istoric, salvare)
- `src/app/api/*`: proxy subțire către GitHub (sesiune în cookie criptat)

## Limitări cunoscute
- Lista de proiecte e salvată în browser, deci fiecare utilizator își adaugă singur repo-urile.
- Fără sincronizare în timp real: comentariile noi apar la Refresh sau când revii în tab.
- Tabelele și imaginile apar ca text Markdown în editor. În modul citire sunt afișate normal.
- Nu se pot comenta blocurile de cod.
