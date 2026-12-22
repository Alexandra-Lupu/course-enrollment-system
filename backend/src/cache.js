// cache pentru lista de cursuri (optimizarea SCL)
// se goleste la orice inscriere, anulare sau modificare
// COURSE_CACHE_TTL_MS din .env, 0 = oprit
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
