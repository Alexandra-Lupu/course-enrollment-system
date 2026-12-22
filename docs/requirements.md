# Cerinte - Inscriere la cursuri optionale

## Actori si roluri

| Rol | Ce poate face | Ce NU poate face |
|-----|---------------|------------------|
| **Student** (`STUDENT`) | isi face cont, cauta cursuri, se inscrie, isi anuleaza inscrierile, isi vede starea | nu poate crea/modifica cursuri, nu vede rapoarte, nu poate anula inscrierea altcuiva |
| **Administrator** (`ADMIN`) | creeaza si modifica cursuri, capacitati, perioade; vede rapoarte si listele de inscrisi; anuleaza orice inscriere | nu se inscrie la cursuri |

Rolul este verificat **pe server** la fiecare cerere (middleware `requireRole`), nu doar in interfata.

## Reguli critice (invariante)

1. **Locurile ocupate nu depasesc capacitatea.** Protejat in baza de date: `UPDATE ... WHERE enrolledCount < capacity` + trigger `courses_capacity_check`.
2. **Un student are cel mult o inscriere activa/in asteptare la acelasi curs.** Protejat in baza de date: index unic partial `one_open_enrollment`.
3. **Operatiile studentului in afara perioadei de inscriere sunt respinse** (raspuns 409 `WINDOW_CLOSED`).
4. Capacitatea nu poate fi scazuta sub numarul de inscrisi activi (409 `CAPACITY_TOO_LOW`).

## Fluxul cu stari (inscrierea)

```
              loc liber                      student/admin anuleaza
  [cerere] ───────────────> ACTIVE ─────────────────────────────> CANCELLED
      │                        ^                                     ^
      │ curs plin              │ se elibereaza un loc                │
      v                        │ (primul venit e promovat)           │
  WAITLISTED ──────────────────┘                                     │
      └──────────────────────────────────────────────────────────────┘
                         student/admin anuleaza
```

Tranzitiile permise sunt scrise explicit in `TRANSITIONS` (backend/src/enrollmentService.js). `CANCELLED` este stare finala.

## Fluxuri utilizator si criterii de acceptare

### F1. Studentul cauta si se inscrie la un curs
- Dat fiind un student logat, cand cauta "Programare", vede doar cursurile care contin textul in titlu sau profesor.
- Poate ordona dupa titlu/profesor/capacitate/termen si poate merge la pagina urmatoare.
- Cand apasa "Inscrie-te" la un curs cu locuri, inscrierea devine `ACTIVE` si locurile ocupate cresc cu 1.
- Cand cursul e plin, intra pe lista de asteptare (`WAITLISTED`).
- A doua inscriere la acelasi curs este respinsa (409 `ALREADY_ENROLLED`).
- In afara perioadei de inscriere, butonul este dezactivat si serverul respinge cererea (409).

### F2. Studentul isi anuleaza inscrierea, iar primul din asteptare primeste locul
- Studentul vede la "Inscrierile mele" toate inscrierile cu starea lor; la cele in asteptare vede si pozitia pe lista.
- Cand anuleaza o inscriere `ACTIVE`, aceasta devine `CANCELLED`, iar primul student `WAITLISTED` devine automat `ACTIVE` si primeste un email (serviciu extern).
- Nu poate anula inscrierea altui student (403). O a doua anulare da 409 `INVALID_TRANSITION`.

### F3. Administratorul gestioneaza cursurile
- Adminul adauga un curs (titlu, profesor, capacitate >= 1, perioada cu inceput < sfarsit). Date invalide -> 400.
- Adminul modifica perioada si capacitatea. Capacitate sub nr. de inscrisi -> 409. Crestere de capacitate -> promovare automata din asteptare.
- Adminul vede raportul de ocupare (capacitate, activi, in asteptare, % ocupare) si lista inscrisilor la fiecare curs.
- Un student care incearca rutele de admin primeste 403.

## Scenariu de volum (din fisa temei)
10.000 de studenti fictivi (seed), 100 utilizatori activi, 20 de cereri concurente pentru ultimul loc, obiectiv p95 < 800 ms pentru listare.

## Integrare externa
Serviciu de email (simulator local, `backend/scripts/mock-email-service.js`). Contract: `POST /send {to, subject, text}` -> `200 {id}`. Timeout 2 s; daca serviciul cade, inscrierea nu este afectata.
