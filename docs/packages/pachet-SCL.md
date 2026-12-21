# Pachet SCL - Scalabilitate si capacitate

**Cerinta:** model explicit de trafic/date, trei niveluri de sarcina, experiment de saturare, optimizare masurabila.

**Implementare**
- `load-test/listare.yml` - 3 niveluri + saturare (Artillery).
- `load-test/pregatire.js` - tokenuri pentru 100 de studenti.
- `load-test/rezumat.js` - tabel cu cereri/s, p50, p95, erori pe fiecare interval de 10 s.
- Optimizare: `backend/src/cache.js` (cache lista cursuri, pornit cu `COURSE_CACHE_TTL_MS`).

**Verificare obligatorie: trei niveluri, saturare, optimizare masurata**
- Inainte: `COURSE_CACHE_TTL_MS=0`, rulare `npm run load` -> `docs/rezultate/listare-inainte.json`
- Dupa: `COURSE_CACHE_TTL_MS=2000`, aceeasi rulare -> `docs/rezultate/listare-dupa.json`
- Comparatia si concluziile: `docs/capacity.md`.

**Decizie:** ADR 002 (`docs/adr/002-cache-listare.md`).
