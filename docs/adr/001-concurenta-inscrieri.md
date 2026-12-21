# ADR 001 - Cum impiedicam supraalocarea locurilor (pachet CON)

## Problema
20 de studenti cer in aceeasi secunda ultimul loc. Daca serverul face "citeste cate locuri sunt ocupate" si apoi "adauga inscrierea" in doi pasi separati, mai multe cereri pot citi "mai e un loc" in acelasi timp si toate se inscriu -> supraalocare.

## Alternative analizate
1. **Verificare doar in cod** (`COUNT(*)` apoi `INSERT`) - simplu, dar gresit la cereri simultane.
2. **Tranzactie + `SELECT ... FOR UPDATE`** - solutia clasica, dar SQLite nu are `FOR UPDATE`.
3. **Contor `enrolledCount` + `UPDATE` conditionat** - `UPDATE Courses SET enrolledCount = enrolledCount + 1 WHERE id = ? AND enrolledCount < capacity`. Baza de date face verificarea si modificarea intr-un singur pas. Daca nu s-a modificat niciun rand, nu mai sunt locuri.
4. **Coada in proces** (cererile de scriere se executa pe rand in Node) - simplu, dar functioneaza doar cu un singur proces server.

## Alegere
Combinatie, pe niveluri:
- **(3) UPDATE conditionat** in tranzactie `BEGIN IMMEDIATE` - regula principala.
- **Trigger in baza de date** care refuza `enrolledCount > capacity` - plasa de siguranta chiar daca un bug ar ocoli codul.
- **Index unic partial** pe (studentId, courseId) pentru inscrieri deschise - impiedica dubla inscriere chiar si la cereri simultane ale aceluiasi student.
- **(4) Coada in proces** pentru tranzactiile de scriere - vezi experimentul de mai jos.

## Experiment / test
`backend/tests/concurrency.test.js`:
- 20 studenti, 1 loc -> exact 1 `ACTIVE`, 19 `WAITLISTED`, `enrolledCount = 1` in baza de date.
- 20 cereri simultane de la acelasi student -> 1 inscriere, 19 raspunsuri 409.
- 30 studenti pe 10 locuri -> exact 10 `ACTIVE`.
Demonstratie pe serverul pornit: `load-test/ultimul-loc.js`.

**Ce am descoperit:** prima versiune (fara coada) dadea erori `SQLITE_BUSY` si teste blocate. Cauza: driverul `sqlite3` ruleaza interogarile pe firele interne ale Node (libuv, 4 fire implicit). Cand 4+ tranzactii asteapta lacatul bazei de date, ocupa toate firele, iar tranzactia care detine lacatul nu mai poate rula -> blocaj pana la timeout. Am adaugat:
- `busyTimeout` de 5 s pe fiecare conexiune (`db.js`);
- coada in proces pentru tranzactii (`enrollmentService.js`, functia `tx`).
Dupa modificare: toate cele 20 de cereri reusesc, fara erori.

## Limite
- Coada functioneaza intr-un singur proces Node. Cu mai multe procese/servere ar fi nevoie de o baza de date cu blocare la nivel de rand (PostgreSQL + `SELECT FOR UPDATE`); UPDATE-ul conditionat si constrangerile ar ramane valabile.
- SQLite accepta un singur scriitor o data, deci inscrierile sunt serializate. Pentru profilul temei (20 cereri simultane) este suficient: o tranzactie dureaza cateva milisecunde.
