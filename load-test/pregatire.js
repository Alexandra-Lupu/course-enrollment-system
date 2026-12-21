// Pas 1 înainte de testul de încărcare: loghează 100 de studenți și salvează tokenurile în tokens.csv.
// (Așa testul măsoară listarea cursurilor, nu login-ul.)  Rulare: node pregatire.js
import fs from 'node:fs';

const BASE = process.env.TARGET || 'http://localhost:3000';
const lines = ['token'];
for (let i = 1; i <= 100; i++) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `student${i}@test.ro`, password: 'parola123' })
  });
  if (!res.ok) throw new Error(`Login eșuat pentru student${i}. Ai rulat "npm run seed" în backend?`);
  lines.push((await res.json()).token);
}
fs.writeFileSync('tokens.csv', lines.join('\n'));
console.log('tokens.csv creat cu 100 de tokenuri');
