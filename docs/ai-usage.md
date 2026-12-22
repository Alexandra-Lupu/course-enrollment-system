# Utilizarea AI

## Instrumente folosite
- **Claude (Anthropic)** - agent de codare: a propus structura proiectului, codul backend/frontend, testele si documentatia. Fiecare modificare a fost citita, rulata si verificata cu testele automate inainte de a fi pastrata.
- **ChatGPT - Codex (OpenAI)** - folosit ca sursa AI suplimentara pentru cod.

Reguli pe care le-am urmat:
- nu am acceptat cod fara sa rulam testele (`npm test`, `npm run e2e`);
- am cerut cod cat mai simplu, pe care il putem explica;
- cand un test a picat, am cautat cauza reala, nu am "reparat" testul.

## Cazuri tehnice 

### Caz 1 - Lupu Alexandra-Elena: blocaj SQLite la 20 de inscrieri simultane
- **Cerinta:** 20 de cereri simultane pentru ultimul loc, fara supraalocare (pachet CON).
- **Interventia agentului:** a propus tranzactie `BEGIN IMMEDIATE` + `UPDATE` conditionat pe contorul de locuri + trigger in baza de date.
- **Inspectie/verificare:** testul `concurrency.test.js` (20 cereri in paralel) a dat erori `SQLITE_BUSY` si s-a blocat.
- **Defect gasit:** prima corectura propusa de agent (hook `afterConnect` pentru `busy_timeout`) nu functiona: Sequelize nu apeleaza acel hook pentru SQLite. A doua (timeout pe fiecare conexiune) a redus problema, dar testul tot se bloca. Cu jurnalul de interogari am vazut ca tranzactia care avea lacatul astepta 5 s intre doua interogari: celelalte tranzactii ocupau toate cele 4 fire interne ale Node.
- **Remediere:** coada in proces pentru tranzactiile de scriere (functia `tx` din `enrollmentService.js`) + `busyTimeout` pe fiecare conexiune.
- **Rezultat:** cele 3 teste de concurenta trec (1 ACTIVE + 19 WAITLISTED, `enrolledCount = 1` in baza de date). Decizia si limitele sunt in ADR 001.

### Caz 2 - Militaru Andreea: Export CSV pentru raportul de ocupare
- **Cerinta:** adminul descarca raportul de ocupare ca fisier CSV.
- **Problema:** un titlu cu virgula sau ghilimele (ex. `Web, React`) ar strica coloanele.
- **Solutie:** functia `csvValue` din `adminRoutes.js` pune astfel de valori intre ghilimele.
- **Verificare:** 2 teste in `courses.test.js`: adminul descarca fisierul, studentul primeste 403, valorile speciale sunt scrise corect.

### Caz 3 - Iuga Iona-Irene: pozitia pe lista de asteptare
- **Cerinta:** studentul trebuie sa vada al catelea este pe lista de asteptare la fiecare curs.
- **Ce a propus AI-ul (Claude):** functia `waitlistPosition` pe server, afisarea pozitiei in pagina "Inscrierile mele" si un test automat.
- **Ce am verificat:** daca pozitia afisata corespunde ordinii in care studentii sunt promovati efectiv, inclusiv cand doi studenti s-au inscris in aceeasi secunda (acelasi `createdAt`).
- **Problema gasita:** daca s-ar numara doar dupa `createdAt`, doi studenti inscrisi simultan ar putea primi aceeasi pozitie sau o ordine diferita de cea reala.
- **Solutie:** pozitia se calculeaza in aceeasi ordine ca promovarea: intai dupa `createdAt`, apoi dupa `id`.
- **Rezultat:** testul din `enrollments.test.js` confirma ca pozitia scade corect cand un student din fata anuleaza sau primeste loc.


Un al doilea defect gasit tot in proiect: in modul productie, ruta 404 era inregistrata inaintea fisierelor React, deci pagina principala dadea 404. L-a gasit testul end-to-end; am mutat servirea fisierelor statice in `app.js`, inainte de 404.