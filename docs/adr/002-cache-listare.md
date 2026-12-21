# ADR 002 - Optimizarea listarii cursurilor (pachet SCL)

## Problema
Listarea cursurilor este cea mai frecventa operatie (fiecare student rasfoieste mai multe pagini). La sarcina mare, fiecare cerere face 2 interogari (COUNT + SELECT) si serializeaza rezultatul in JSON. Testul "inainte" arata ca de la ~600 cereri/s timpul p95 trece de obiectivul de 800 ms.

## Alternative analizate
1. **Indexuri** - exista deja pe `title` si `enrollEnd`; cautarea `LIKE '%text%'` nu poate folosi indexul, iar tabelul are putine cursuri (61), deci castigul ar fi mic.
2. **Cache in memorie cu durata scurta (TTL)** - aceeasi cautare facuta de multi studenti intr-o secunda primeste raspunsul din memorie.
3. **Mai multe procese Node (cluster)** - ajuta la CPU, dar complica coada de scriere si cache-ul.
4. **Cache extern (Redis)** - inca un serviciu de instalat; inutil pentru un singur server.

## Alegere
**(2) Cache in memorie** (`backend/src/cache.js`), cheia = parametrii cererii, TTL configurabil `COURSE_CACHE_TTL_MS` (implicit 2000 ms). Se goleste la orice inscriere, anulare sau modificare de curs, deci numarul de locuri afisat nu ramane vechi dupa o operatie facuta pe acest server.

## Experiment
Acelasi test Artillery (`load-test/listare.yml`), acelasi laptop (i7-1355U, 16 GB RAM, Windows, Node 24), cache oprit vs pornit. Rezultate complete in `docs/capacity.md` si `docs/rezultate/`.

| | Fara cache | Cu cache (2 s) |
|--|--|--|
| p95 la profilul temei (~100 cereri/s) | 11-15 ms | 6 ms |
| p95 la ~250 cereri/s | 31-40 ms | 5-6 ms |
| p95 la sarcina mare | 872 ms la 595 cereri/s | 44 ms la 907 cereri/s |
| Throughput maxim observat | ~810 cereri/s | ~1266 cereri/s |
| Capacitate estimata (p95 < 800 ms) | ~500 cereri/s | ~1000 cereri/s |

## Limite
- In timpul unui val de inscrieri, cache-ul se goleste des, deci castigul scade.
- Cache-ul este in memoria unui singur proces; cu mai multe servere ar trebui un cache comun.
- Un student poate vedea pana la 2 s un numar de locuri usor vechi venit din alta cerere; regula reala de capacitate este verificata oricum la inscriere, in baza de date.
- Testul de incarcare a rulat pe acelasi laptop cu serverul, deci la saturare si generatorul de trafic consuma CPU.
