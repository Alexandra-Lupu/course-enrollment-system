// Cache în memorie pentru lista de cursuri (optimizarea măsurată pentru pachetul SCL).
// Aceeași căutare făcută de mulți studenți în aceeași secundă -> o singură interogare în baza de date.
// Se golește la orice înscriere/anulare/modificare, ca locurile afișate să fie corecte.
// Pornire: COURSE_CACHE_TTL_MS=2000 în .env  (0 sau lipsă = cache oprit, pentru măsurarea "înainte")
const store = new Map();

const ttl = () => Number(process.env.COURSE_CACHE_TTL_MS || 0);

export function getCached(key) {
  const entry = store.get(key);
  if (!entry || Date.now() - entry.time > ttl()) return null;
  return entry.data;
}

export function setCached(key, data) {
  if (ttl() > 0) store.set(key, { data, time: Date.now() });
}

export function clearCache() {
  store.clear();
}
