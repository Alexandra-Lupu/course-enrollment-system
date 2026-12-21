# Inscriere la cursuri optionale

Aplicatie web full-stack: studentii aleg cursuri optionale cu locuri limitate, administratorii gestioneaza cursurile, capacitatile, perioadele de inscriere si listele de asteptare.

**Tehnologii:** Node.js + Express (API REST), Sequelize + SQLite, React + Vite, JWT + bcrypt, teste cu `node:test` + Supertest + c8, E2E cu Playwright, incarcare cu Artillery.
**Pachete arhitecturale:** CON (concurenta) + SCL (scalabilitate).

## Structura
```
backend/     API Express, modele, reguli de business, teste, seed
frontend/    interfata React (SPA) + teste end-to-end
load-test/   test de incarcare (Artillery) si demonstratia "ultimul loc"
docs/        cerinte, arhitectura, ADR, testare, capacitate, utilizare AI, pachete
```

## Cerinte
Node.js 22 sau mai nou si npm.

## Instalare
```bash
cd backend  && npm install && cp .env.example .env     # pe Windows: copy .env.example .env
cd ../frontend && npm install
cd ../load-test && npm install
```

## Configurare (`backend/.env`)

| Variabila | Rol | Valoare implicita |
|-----------|-----|-------------------|
| `PORT` | portul serverului | `3000` |
| `DB_FILE` | fisierul bazei de date SQLite | `./data.sqlite` |
| `JWT_SECRET` | secretul pentru semnarea tokenurilor (text lung, aleatoriu) | - |
| `CLIENT_ORIGIN` | adresa interfetei, pentru CORS | `http://localhost:5173` |
| `EMAIL_SERVICE_URL` | serviciul extern de email (gol = dezactivat) | `http://localhost:4001` |
| `EMAIL_TIMEOUT_MS` | timeout pentru serviciul de email | `2000` |
| `COURSE_CACHE_TTL_MS` | durata cache-ului pentru lista de cursuri (0 = oprit) | `2000` |

## Date de test (seed)
```bash
cd backend
npm run seed      # 1 admin, 10.000 studenti, 61 cursuri (sterge baza existenta)
```
Conturi: `admin@test.ro` / `parola123`, `student1@test.ro` ... `student10000@test.ro` / `parola123`.

## Rulare in dezvoltare
3 terminale:
```bash
cd backend  && npm run dev          # API pe http://localhost:3000
cd backend  && npm run mock-email   # simulatorul serviciului de email pe portul 4001 (optional)
cd frontend && npm run dev          # interfata pe http://localhost:5173
```

## Testare si coverage
```bash
cd backend  && npm test              # teste unitate + integrare + negative + concurenta
cd backend  && npm run coverage      # raport in consola si in backend/coverage/index.html
cd frontend && npx playwright install chromium && npm run e2e   # teste end-to-end
```

## Test de incarcare
```bash
cd backend && npm run seed && npm start      # serverul trebuie sa ruleze
cd load-test
node pregatire.js        # 100 de tokenuri de student
npm run load             # 3 niveluri + saturare
npm run report           # tabel p50 / p95 / erori
node ultimul-loc.js      # demonstratie CON: 20 de cereri pentru un singur loc
```
Detalii: `docs/capacity.md`.

## Productie
```bash
cd frontend && npm run build
cd ../backend
# Linux/Mac:
NODE_ENV=production npm start
# Windows (PowerShell):
$env:NODE_ENV="production"; npm start
```
Aplicatia completa este pe http://localhost:3000 (serverul trimite si interfata).

## Documentatie
- `docs/requirements.md` - roluri, reguli, fluxuri, criterii de acceptare
- `docs/architecture.md` - arhitectura, model de date, API, securitate
- `docs/adr/` - deciziile pentru CON si SCL
- `docs/testing.md` - teste, coverage, lacune
- `docs/capacity.md` - test de incarcare si capacitate
- `docs/ai-usage.md` - utilizarea AI si cazurile tehnice
- `docs/packages/` - verificarile pachetelor CON si SCL
