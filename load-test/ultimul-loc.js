// demo CON: 20 de studenti cer simultan ultimul loc
const BASE = process.env.TARGET || 'http://localhost:3000';
const post = (path, body, token) => fetch(`${BASE}/api${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: body ? JSON.stringify(body) : undefined
}).then(async (r) => ({ status: r.status, body: await r.json() }));

// studentii 9001-9020 si cursul cu un singur loc
const tokens = [];
for (let i = 9001; i <= 9020; i++) tokens.push((await post('/auth/login', { email: `student${i}@test.ro`, password: 'parola123' })).body.token);
const list = await fetch(`${BASE}/api/courses?search=un singur loc`, { headers: { Authorization: `Bearer ${tokens[0]}` } }).then((r) => r.json());
const course = list.items[0];
console.log(`Curs: "${course.title}" (id ${course.id}), capacitate ${course.capacity}, ocupate ${course.enrolledCount}`);

const results = await Promise.all(tokens.map((t) => post(`/courses/${course.id}/enroll`, null, t)));
const count = (s) => results.filter((r) => r.body.status === s).length;
console.log(`Răspunsuri: ${count('ACTIVE')} ACTIVE, ${count('WAITLISTED')} WAITLISTED, ${results.filter((r) => r.status >= 400).length} erori`);

const admin = (await post('/auth/login', { email: 'admin@test.ro', password: 'parola123' })).body.token;
const report = await fetch(`${BASE}/api/admin/reports`, { headers: { Authorization: `Bearer ${admin}` } }).then((r) => r.json());
const row = report.find((r) => r.id === course.id);
console.log(`Starea din baza de date: capacitate ${row.capacity}, activi ${row.active}, în așteptare ${row.waitlisted}`);
console.log(row.active <= row.capacity ? 'OK: fără supraalocare' : 'PROBLEMĂ: supraalocare!');
