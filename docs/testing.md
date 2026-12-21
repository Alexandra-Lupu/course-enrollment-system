# Testare

## Cum rulez
```bash
cd backend
npm test            # toate testele backend (51)
npm run coverage    # teste + raport coverage (text in consola + HTML in backend/coverage/index.html)

cd ../frontend
npx playwright install chromium   # o singura data
npm run e2e                       # 3 teste end-to-end in browser
```

## Ce teste avem

| Fisier | Tip | Ce verifica |
|--------|-----|-------------|
| `tests/unit.test.js` | unitate | masina de stari (tranzitii permise/interzise), perioada de inscriere, validari, formatul erorilor |
| `tests/auth.test.js` | integrare + negative | inregistrare, login, parola hash-uita, nu te poti face ADMIN, email duplicat, JSON stricat, token lipsa/fals |
| `tests/courses.test.js` | integrare + negative | filtrare, ordonare, paginare, parametri ciudati, admin creeaza/modifica, **studentul primeste 403 pe rutele de admin**, validari 400 |
| `tests/enrollments.test.js` | integrare + negative | flux complet loc -> asteptare -> anulare -> promovare, dubla inscriere, perioada inchisa, anularea altui student (403), anulare repetata (409), capacitate prea mica, promovare la crestere de capacitate, **invariantele direct in baza de date** (trigger, index unic) |
| `tests/concurrency.test.js` | pachet CON | 20 cereri simultane pentru 1 loc; 20 cereri simultane de la acelasi student; 30 studenti pe 10 locuri - verificand raspunsurile SI baza de date |
| `tests/cache.test.js` | pachet SCL | cache-ul expira, se goleste dupa inscriere si dupa modificari de admin |
| `tests/notifier.test.js` | integrare externa | serviciul de email: succes, eroare 500, timeout, neconfigurat |
| `frontend/e2e/flows.spec.js` | end-to-end | student: cauta, se inscrie, vede, anuleaza; al doilea student intra pe lista de asteptare; admin adauga curs; studentul nu intra pe pagina de admin |

Fiecare fisier de test are propria baza de date temporara, creata si stearsa automat.

## Coverage (backend)

Ultima rulare:

| | Statements | Branches |
|--|--|--|
| Total `backend/src` | 99.4% | 92.8% |
| Prag propus | 70% | 60% |

**Excluderi (justificate):**
- `src/server.js` - doar porneste serverul (2 linii); este rulat de testul E2E, nu de testele unitare.
- `scripts/` (seed, simulator email, server E2E) - unelte de dezvoltare, nu logica aplicatiei.
- `node_modules/`, configurari, `frontend/` - dependente si cod de interfata (acoperit de E2E).

## Functionalitati insuficient testate si riscuri
- **Interfata React** are doar 3 teste E2E; nu sunt testate toate starile de eroare din pagini (ex. serverul cade in timp ce lista se incarca). Risc: mesaj de eroare nepotrivit afisat utilizatorului.
- **Ramura de productie** din `app.js` (servirea fisierelor React) e acoperita doar de E2E, nu de coverage-ul backend.
- **Expirarea tokenului** (8 ore) nu este testata cu timp real; este testat doar tokenul invalid.
- **Mai multe procese server** nu sunt testate; coada de scriere si cache-ul presupun un singur proces (vezi ADR 001 si 002).
- **Notificarea dupa promovare** e testata doar cand serviciul e oprit; daca serviciul raspunde lent, anularea asteapta pana la 2 s.
