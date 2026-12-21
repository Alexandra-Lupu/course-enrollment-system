// Afișează un tabel simplu din rezultatul Artillery: pe fiecare interval de 10 s
// -> cereri/secundă (throughput), p50, p95, erori.   Rulare: node rezumat.js rezultate/listare.json
import fs from 'node:fs';

const file = process.argv[2] || 'rezultate/listare.json';
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const rows = data.intermediate.map((p, i) => {
  const c = p.counters;
  const sum = (test) => Object.entries(c).filter(([k]) => test(k)).reduce((s, [, v]) => s + v, 0);
  const requests = c['http.requests'] || 0;
  // erori = răspunsuri 4xx/5xx + cereri fără răspuns (timeout, conexiune refuzată)
  const errors = sum((k) => /^http\.codes\.[45]/.test(k)) + sum((k) => k.startsWith('errors.'));
  const finished = sum((k) => k.startsWith('http.codes.')) + sum((k) => k.startsWith('errors.'));
  const rt = p.summaries['http.response_time'] || {};
  return {
    'secunde': `${i * 10}-${i * 10 + 10}`,
    'cereri/s': Math.round(requests / 10),
    'p50 ms': rt.median ?? '-',
    'p95 ms': rt.p95 ?? '-',
    'erori': errors,
    'rata erori %': finished ? ((100 * errors) / finished).toFixed(1) : '0'
  };
});
console.table(rows);
const t = data.aggregate.summaries['http.response_time'];
console.log(`TOTAL: ${data.aggregate.counters['http.requests']} cereri, p50=${t.median} ms, p95=${t.p95} ms, p99=${t.p99} ms`);
