# Capacitate si performanta

## Modelul de sarcina (din fisa temei)
- Date: 10.000 studenti (seed), 61 cursuri.
- Utilizatori: 100 activi simultan; fiecare face 5 listari cu 1 s pauza intre ele.
- Operatii: listare cursuri cu cautare/ordonare/paginare (cea mai frecventa operatie).
- Obiectiv: **p95 < 800 ms** pentru listare, rata erorilor < 1%.
- Concurenta: 20 cereri simultane pentru ultimul loc (vezi ADR 001).

## Mediul de test
- Laptop: Intel Core i7-1355U (generatia 13, 10 nuclee, 12 fire, 1,7 GHz), 16 GB RAM DDR4 3200 MT/s, SSD NVMe, Windows.
- Node.js 24.12.0, SQLite (fisier, mod WAL), un singur proces Node.
- Generatorul de trafic (Artillery) a rulat **pe acelasi laptop** cu serverul.
- Cifrele sunt valabile doar pentru acest laptop; pe alt calculator se ruleaza din nou testul.

## Cum se ruleaza
```bash
cd backend && npm run seed && npm start      # terminal 1 (COURSE_CACHE_TTL_MS=0 pentru "inainte", 2000 pentru "dupa")
cd load-test && node pregatire.js && npm run load && npm run report   # terminal 2
```

## Nivelurile de sarcina

| Nivel | Utilizatori noi/s | Utilizatori activi | Cereri/s |
|-------|------|------|------|
| 1 - usor | 5 | ~25 | ~25 |
| 2 - profilul temei | 20 | ~100 | ~100 |
| 3 - dublu | 50 | ~250 | ~250 |
| saturare | 50 -> 400 | pana la ~2000 | cat suporta serverul |

## Rezultate "inainte" (fara cache)

| Nivel | Cereri/s | p50 | p95 | Erori |
|-------|---------|-----|-----|-------|
| 1 | ~25 | 4-8 ms | 10-73 ms (primele secunde: pornire la rece) | 0% |
| 2 (profilul temei) | ~100 | 5 ms | 11-15 ms | 0% |
| 3 | ~250 | 8 ms | 31-40 ms | 0% |
| saturare, la ~270 cereri/s | 273 | 11 ms | 55 ms | 0% |
| saturare, la ~600 cereri/s | 595 | 296 ms | 872 ms | 0% |
| saturare, maxim | 624-810 | 2,4-6,8 s | 3,9-7,7 s | 0% |

Tabel complet: `docs/rezultate/tabel-inainte.txt`, date brute: `docs/rezultate/listare-inainte.json`.

## Rezultate "dupa" (cache 2 s)

| Nivel | Cereri/s | p50 | p95 | Erori |
|-------|---------|-----|-----|-------|
| 1 | ~25 | 2-3 ms | 7-9 ms | 0% |
| 2 (profilul temei) | ~100 | 2 ms | 6 ms | 0% |
| 3 | ~250 | 2 ms | 5-6 ms | 0% |
| saturare, la ~360 cereri/s | 363 | 3 ms | 14 ms | 0% |
| saturare, la ~900 cereri/s | 907 | 5 ms | 44 ms | 0% |
| saturare, maxim | 927-1266 | 7-12 ms | 2,2-4,7 s | 0% |

Tabel complet: `docs/rezultate/tabel-dupa.txt`, date brute: `docs/rezultate/listare-dupa.json`.

## Comparatie inainte / dupa (acelasi laptop, acelasi test)

| | Fara cache | Cu cache | |
|--|--|--|--|
| p95 la profilul temei (~100 cereri/s) | 11-15 ms | 6 ms | ~2x mai rapid |
| p95 la ~250 cereri/s | 31-40 ms | 5-6 ms | ~6x mai rapid |
| p95 la ~600 / ~900 cereri/s | 872 ms (la 595), peste obiectiv | 44 ms (la 907) | sub obiectiv, la sarcina mai mare |
| Throughput maxim observat | ~810 cereri/s | ~1266 cereri/s | +56% |

## Concluzii
- **Obiectivul temei este atins:** la profilul temei (100 utilizatori activi) p95 este 11-15 ms fara cache si 6 ms cu cache, mult sub 800 ms, fara erori.
- **Capacitate sustinuta estimata** (p95 < 800 ms): aproximativ **500 cereri/s fara cache** (la 595 cereri/s p95 este deja 872 ms, peste obiectiv) si aproximativ **1000 cereri/s cu cache** (la 907 cereri/s p95 este inca 44 ms). Adica de ~5 ori, respectiv ~10 ori profilul temei, pe acest laptop.
- **Blocajul identificat:** un singur proces Node foloseste un singur fir de executie pentru JSON + Sequelize + verificarea tokenului. Peste aceasta limita cererile stau la coada si latenta creste brusc (de la zeci de ms la secunde), dar nu apar erori. Cache-ul elimina interogarile repetate in baza de date si muta pragul mai sus.
- **Al doilea blocaj, pentru scrieri:** SQLite accepta un singur scriitor, deci inscrierile sunt serializate (vezi ADR 001).
- **Repetabilitate:** testul "inainte" a fost rulat de doua ori pe acelasi laptop; a doua rulare (cea salvata) a dat rezultate foarte apropiate de prima (p95 1130 ms la 602 cereri/s, maxim ~806 cereri/s).
- **Limite ale masuratorii:** Artillery a rulat pe acelasi laptop si a consumat si el CPU la saturare; laptopul avea si alte aplicatii deschise; ultimele intervale contin si cereri ramase in asteptare de la faza anterioara.
