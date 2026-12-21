# Pachet CON - Concurenta si consistenta

**Cerinta:** operatii concurente asupra aceleiasi resurse limitate (locurile unui curs); integritatea protejata de server/baza de date.

**Implementare**
- `backend/src/enrollmentService.js` - `takeSeat()` (UPDATE conditionat), tranzactii `IMMEDIATE`, coada de scriere `tx()`.
- `backend/src/db.js` - trigger `courses_capacity_check`, `busyTimeout` pe conexiuni.
- `backend/src/models.js` - index unic partial `one_open_enrollment`.

**Verificare obligatorie: 20 cereri pentru un loc + verificare finala in baza de date**
- Automat: `cd backend && node --test tests/concurrency.test.js`
- Demonstratie pe serverul pornit: `cd load-test && node ultimul-loc.js`
  Rezultat obtinut: `1 ACTIVE, 19 WAITLISTED, 0 erori` / `capacitate 1, activi 1, in asteptare 19` / `OK: fara supraalocare`.

**Decizie:** ADR 001 (`docs/adr/001-concurenta-inscrieri.md`).
