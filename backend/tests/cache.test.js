// Teste pentru cache-ul listei de cursuri (optimizarea SCL)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, resetDb, closeDb, makeUser, makeCourse } from './helpers.js';
import { getCached, setCached, clearCache } from '../src/cache.js';

let student, admin;
before(async () => {
  await resetDb();
  student = await makeUser(); admin = await makeUser('ADMIN');
});
after(() => { delete process.env.COURSE_CACHE_TTL_MS; return closeDb(); });

test('cache oprit (TTL 0) -> nu păstrează nimic', () => {
  delete process.env.COURSE_CACHE_TTL_MS;
  setCached('k', { a: 1 });
  assert.equal(getCached('k'), null);
});

test('cache pornit -> păstrează, apoi expiră', async () => {
  process.env.COURSE_CACHE_TTL_MS = '50';
  setCached('k', { a: 1 });
  assert.deepEqual(getCached('k'), { a: 1 });
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(getCached('k'), null);
  clearCache();
});

test('după înscriere, lista arată imediat locurile noi (cache golit)', async () => {
  process.env.COURSE_CACHE_TTL_MS = '60000';
  const course = await makeCourse({ capacity: 3, title: 'Cache curs' });
  const first = await request(app).get('/api/courses?search=Cache').set(student.auth);
  assert.equal(first.body.items[0].enrolledCount, 0);

  await request(app).post(`/api/courses/${course.id}/enroll`).set(student.auth);
  const second = await request(app).get('/api/courses?search=Cache').set(student.auth);
  assert.equal(second.body.items[0].enrolledCount, 1);
});

test('după ce adminul adaugă un curs, apare imediat în listă', async () => {
  const before = await request(app).get('/api/courses?search=Nou').set(student.auth);
  assert.equal(before.body.total, 0);
  const day = 86400000;
  await request(app).post('/api/admin/courses').set(admin.auth).send({
    title: 'Nou adăugat', teacher: 'Prof X', capacity: 5,
    enrollStart: new Date(Date.now() - day), enrollEnd: new Date(Date.now() + day)
  });
  const after = await request(app).get('/api/courses?search=Nou').set(student.auth);
  assert.equal(after.body.total, 1);
});
