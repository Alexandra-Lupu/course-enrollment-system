// Pregătire comună pentru teste: bază de date temporară, aplicație, utilizatori și cursuri
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

// Fiecare fișier de test are propria bază de date (fișier temporar), deci testele nu se încurcă
const file = path.join(os.tmpdir(), `test-${process.pid}-${Date.now()}.sqlite`);
process.env.DB_FILE = file;
process.env.JWT_SECRET = 'secret-doar-pentru-teste';
process.env.EMAIL_SERVICE_URL = ''; // gol = notificări oprite (dotenv nu suprascrie)

const { initDb, sequelize } = await import('../src/db.js');
const models = await import('../src/models.js');
const { createApp } = await import('../src/app.js');
const { createToken } = await import('../src/auth.js');

export const { User, Course, Enrollment } = models;
export { sequelize };
export const app = createApp();

export async function resetDb() {
  await initDb({ reset: true });
}

export async function closeDb() {
  await sequelize.close();
  for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
}

let counter = 0;
// Creează un utilizator și întoarce { user, token, auth } (auth = antetul gata de folosit)
export async function makeUser(role = 'STUDENT') {
  counter++;
  const user = await User.create({ name: `User ${counter}`, email: `u${counter}@test.ro`, passwordHash: 'x', role });
  const token = createToken(user);
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
}

const day = 24 * 3600 * 1000;
// Curs deschis acum (sau închis, dacă open = false)
export function makeCourse({ capacity = 2, open = true, title = 'Curs test' } = {}) {
  const now = Date.now();
  return Course.create({
    title, teacher: 'Prof Test', capacity,
    enrollStart: new Date(open ? now - day : now + day),
    enrollEnd: new Date(open ? now + day : now + 2 * day)
  });
}
