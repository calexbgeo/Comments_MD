---
name: functionalitati
description: Actualizează docs/FUNCTIONALITATI.md (lista de funcționalități RemarkMD) din conversațiile cu Claude și din git. Extrage ce a cerut utilizatorul și ce s-a implementat, adaugă funcționalitățile noi, schimbă statusurile și completează jurnalul de cereri. Folosește-l când utilizatorul cere să actualizezi documentul de funcționalități, să notezi o cerere nouă sau după ce s-a terminat o funcționalitate.
argument-hint: "[detalii opționale, ex: „doar din ultima zi” sau „adaugă că X e cerut”]"
---

# Actualizează documentul de funcționalități

Ținta este `docs/FUNCTIONALITATI.md`, relativ la rădăcina repo-ului RemarkMD (Comments_MD).
Scrie documentul în română, în stilul existent. Instrucțiunile utilizatorului din `$ARGUMENTS` au prioritate.

## 1. Strânge sursele

1. **Conversația curentă**: cererile și ce ai implementat în sesiunea asta.
2. **Conversațiile anterioare**, inclusiv părțile compactate. Rulează:
   ```bash
   node .claude/skills/functionalitati/extract-requests.mjs --since <data „Ultima actualizare” din document>
   ```
   Scriptul afișează, în ordine cronologică, mesajele utilizatorului din toate transcrierile Claude Code care menționează proiectul. Token-urile GitHub sunt mascate. Fără `--since` primești tot istoricul. Dacă `node` nu e în PATH, rulează mai întâi `export PATH="$HOME/.local/node/bin:$PATH"`.
3. **Git**, ca dovadă a ce s-a implementat:
   ```bash
   git log --format='%h %ad %s%n%b' --date=short
   git status --short
   ```
   Un commit pe `main` care a ajuns pe GitHub înseamnă că funcționalitatea e publicată, pentru că Vercel face deploy automat. Verifică cu `git status -sb` că nu e „ahead”.
4. **Codul**, doar când nu e clar ce face efectiv o funcționalitate. Caută rapid în `src/`.

## 2. Clasifică fiecare cerere

Fiecare cerere de funcționalitate se încadrează într-unul din cazurile de mai jos:

| Situație | Ce faci |
|---|---|
| Există deja o intrare F-xx | Actualizezi statusul, detaliile, commit-urile și adaugi data cererii noi |
| E nouă | Adaugi intrarea `F-<următorul număr>` |
| Bug raportat de utilizator | Intră la funcționalitatea afectată, sau într-o intrare nouă dacă e un comportament nou |
| E doar o întrebare, o operațiune (push, deploy, „intră în folder”) sau o discuție | Nu intră în document |

Pentru status, folosește legenda din document:

| Status | Când |
|---|---|
| ✅ | Există commit care o implementează și e pe `main` |
| 🚧 | E început, dar fără commit, nepublicat sau parțial |
| 📝 | E cerut, dar nu e început |
| 💡 | E propus de Claude, iar utilizatorul n-a cerut-o încă |
| ❌ | Utilizatorul a renunțat |

## 3. Editează documentul

- **ID-uri:** stabile, nu le renumerota și nu le refolosi. Intrările noi primesc următorul număr liber, chiar dacă stau în altă secțiune decât cele vecine.
- **Sumar:** un rând pentru fiecare F-xx, cu ID, funcționalitate, zonă, status, data cererii și commit.
- **Secțiunea zonei:** Proiecte și autentificare / Comentarii / Editare / Versionare și colaborare / Agenți AI / Interfață / Infrastructură și documentație / Idei și backlog. O intrare are formatul:
  ```markdown
  ### F-NN · Titlu scurt <status>
  - **Cerut (AAAA-LL-ZZ):** „citat scurt din cererea utilizatorului” (cuvintele lui, cu diacritice corectate)
  - **Implementat:** ce face concret, din perspectiva utilizatorului (butoane, comportament), plus detaliul tehnic relevant
  - **De știut:** (opțional) limitări sau capcane
  - **Commit:** hash-uri scurte
  ```
- **Jurnal cereri:** un rând pentru fiecare mesaj de cerere, cu data, rezumatul și ID-urile atinse.
- **Ultima actualizare:** pune data de azi.
- Când o idee 💡 devine cerută, mut-o din „Idei și backlog” în secțiunea zonei ei, cu același ID.
- **Nu inventa.** Dacă nu găsești commit-ul, lasă „—”. Dacă nu știi dacă e gata, folosește 🚧 și spune-i utilizatorului.
- **Fără date sensibile:** fără token-uri, secrete sau emailuri. Persoanele apar doar prin login-ul GitHub, dacă e relevant.

## 4. Raportează

La final, spune-i utilizatorului pe scurt:
- câte intrări noi au apărut și care sunt;
- ce statusuri s-au schimbat;
- ce n-ai putut verifica.

Nu face commit și nu face push decât dacă îți cere. Dacă îți cere, commit-ul are mesajul `docs: update FUNCTIONALITATI.md`.
