# Arhitectura

```
 Browser (React + Vite, SPA)
      │  fetch /api/...  + antet "Authorization: Bearer <token>"
      v
 Express (Node.js)  ── middleware: CORS, JSON, requireAuth, requireRole, errorHandler
      │
      ├── routes/authRoutes.js        /api/auth        (register, login, me)
      ├── routes/courseRoutes.js      /api/courses     (listare, detalii, inscriere)
      ├── routes/enrollmentRoutes.js  /api/enrollments (ale mele, anulare)
      ├── routes/adminRoutes.js       /api/admin       (cursuri, rapoarte)  - doar ADMIN
      │
      ├── enrollmentService.js  -> regulile de business, tranzactii, masina de stari
      ├── cache.js              -> cache lista cursuri (SCL)
      ├── notifier.js           -> serviciul extern de email (cu timeout)
      v
 Sequelize  ->  SQLite (fisier data.sqlite, mod WAL)
                 trigger capacitate + index unic partial
```

## Modelul de date

| Tabel | Coloane principale | Constrangeri |
|-------|-------------------|--------------|
| Users | id, name, email, passwordHash, role | email UNIQUE, role in (STUDENT, ADMIN) |
| Courses | id, title, teacher, description, capacity, enrolledCount, enrollStart, enrollEnd | capacity >= 1; trigger: 0 <= enrolledCount <= capacity |
| Enrollments | id, studentId (FK), courseId (FK), status, createdAt | FK cu CASCADE; UNIQUE(studentId, courseId) WHERE status in (ACTIVE, WAITLISTED) |

`enrolledCount` este un contor tinut la zi in aceeasi tranzactie cu inscrierea. Asa verificarea "mai sunt locuri?" si ocuparea locului sunt **o singura comanda SQL** (atomica).

## API

| Metoda | Ruta | Cine | Ce face |
|--------|------|------|---------|
| POST | /api/auth/register | oricine | cont nou de student |
| POST | /api/auth/login | oricine | intoarce token JWT |
| GET | /api/auth/me | logat | datele mele |
| GET | /api/courses?search&sort&order&page&limit&available | logat | listare cu filtrare/ordonare/paginare |
| GET | /api/courses/:id | logat | detalii curs |
| POST | /api/courses/:id/enroll | STUDENT | inscriere (ACTIVE sau WAITLISTED) |
| GET | /api/enrollments/me | logat | inscrierile mele (cu `waitlistPosition` pentru cele in asteptare) |
| POST | /api/enrollments/:id/cancel | proprietarul sau ADMIN | anulare + promovare din asteptare |
| POST | /api/admin/courses | ADMIN | curs nou |
| PUT | /api/admin/courses/:id | ADMIN | modificare (inclusiv capacitate) |
| GET | /api/admin/courses/:id/enrollments | ADMIN | inscrisii unui curs |
| GET | /api/admin/reports | ADMIN | raport ocupare |

Toate erorile au acelasi format: `{ "error": { "code": "WINDOW_CLOSED", "message": "..." } }`.
Coduri: 400 validare, 401 neautentificat, 403 fara drepturi, 404 nu exista, 409 conflict cu o regula de business, 500 eroare interna (fara detalii).

## Securitate (baza obligatorie)

- **Parole:** salvate doar ca hash bcrypt (10 runde). Hash-ul nu apare niciodata in raspunsuri.
- **Token:** JWT semnat cu `JWT_SECRET` din `.env` (nu este pe GitHub; exista doar `.env.example`), expira in 8 ore. In browser este pastrat in `localStorage` si trimis in antetul `Authorization`. Nu folosim cookie-uri, deci nu avem risc CSRF; riscul principal este XSS, redus de faptul ca React escapeaza automat textul afisat.
- **Autorizare:** rolul se verifica pe server pe fiecare ruta; pe obiect: un student poate anula doar inscrierile cu `studentId` egal cu id-ul lui.
- **CORS:** acceptam doar originea interfetei (`CLIENT_ORIGIN`). In productie interfata este servita de acelasi server, deci CORS nu mai e necesar.
- **SQL injection:** Sequelize trimite valorile ca parametri; ordonarea accepta doar campuri dintr-o lista permisa.
- **Erori si jurnale:** erorile neasteptate sunt scrise in consola doar cu mesajul, iar clientul primeste "Eroare interna". Nu scriem parole sau tokenuri in jurnale. Login gresit da acelasi mesaj indiferent daca emailul exista.
- **Validare:** toate datele primite sunt validate pe server (`validation.js`); body JSON limitat la 100 KB.

## Mod productie
`npm run build` in frontend, apoi `NODE_ENV=production` in backend: serverul Express trimite si fisierele React din `frontend/dist` (o singura adresa, un singur proces).
