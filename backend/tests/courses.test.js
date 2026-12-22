import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, resetDb, closeDb, makeUser, makeCourse, Course } from './helpers.js';
import { csvValue } from '../src/routes/adminRoutes.js';

let admin, student;
const day = 24 * 3600 * 1000;

before(async () => {
  await resetDb();
  admin = await makeUser('ADMIN');
  student = await makeUser('STUDENT');
  // 12 cursuri, 3 de la Ionescu
  for (let i = 1; i <= 12; i++) {
    const c = await makeCourse({ title: `Curs ${String(i).padStart(2, '0')}`, capacity: i });
    if (i <= 3) await c.update({ teacher: 'Ionescu' });
  }
  await Course.update({ enrolledCount: 1 }, { where: { capacity: 1 } });
});
after(closeDb);

test('listare cu paginare: total corect și pagina a doua', async () => {
  const res = await request(app).get('/api/courses?page=2&limit=5').set(student.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 12);
  assert.equal(res.body.items.length, 5);
  assert.equal(res.body.items[0].title, 'Curs 06');
});

test('căutare după titlu sau profesor', async () => {
  const res = await request(app).get('/api/courses?search=Ionescu').set(student.auth);
  assert.equal(res.body.total, 3);
});

test('ordonare descrescătoare după capacitate', async () => {
  const res = await request(app).get('/api/courses?sort=capacity&order=desc&limit=3').set(student.auth);
  assert.deepEqual(res.body.items.map((c) => c.capacity), [12, 11, 10]);
});

test('filtru "doar cu locuri libere" ascunde cursul plin', async () => {
  const res = await request(app).get('/api/courses?available=true&limit=50').set(student.auth);
  assert.equal(res.body.total, 11);
  assert.ok(!res.body.items.some((c) => c.title === 'Curs 01'));
});

test('parametri ciudați nu strică listarea (sort necunoscut, limit uriaș)', async () => {
  const res = await request(app).get('/api/courses?sort=DROP TABLE&limit=99999&page=-3').set(student.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.limit, 50);
  assert.equal(res.body.page, 1);
});

test('detalii curs și curs inexistent', async () => {
  const list = await request(app).get('/api/courses').set(student.auth);
  const id = list.body.items[0].id;
  assert.equal((await request(app).get(`/api/courses/${id}`).set(student.auth)).status, 200);
  assert.equal((await request(app).get('/api/courses/99999').set(student.auth)).status, 404);
});

test('detalii curs: nr. in asteptare si inscrierea mea', async () => {
  const course = await makeCourse({ capacity: 1, title: 'Detalii' });
  const other = await makeUser();
  await request(app).post(`/api/courses/${course.id}/enroll`).set(other.auth);

  const before = await request(app).get(`/api/courses/${course.id}`).set(student.auth);
  assert.equal(before.body.waitlisted, 0);
  assert.equal(before.body.myEnrollment, null);

  await request(app).post(`/api/courses/${course.id}/enroll`).set(student.auth);
  const after = await request(app).get(`/api/courses/${course.id}`).set(student.auth);
  assert.equal(after.body.waitlisted, 1);
  assert.equal(after.body.myEnrollment.status, 'WAITLISTED');
  assert.equal(after.body.myEnrollment.waitlistPosition, 1);
});

test('listarea cere autentificare', async () => {
  assert.equal((await request(app).get('/api/courses')).status, 401);
});

const newCourse = () => ({
  title: 'Curs nou', teacher: 'Prof Nou', capacity: 30, description: 'desc',
  enrollStart: new Date(Date.now() - day).toISOString(), enrollEnd: new Date(Date.now() + day).toISOString()
});

test('adminul creează un curs', async () => {
  const res = await request(app).post('/api/admin/courses').set(admin.auth).send(newCourse());
  assert.equal(res.status, 201);
  assert.equal(res.body.enrolledCount, 0);
});

test('studentul NU poate crea cursuri, vedea rapoarte sau liste de înscriși -> 403', async () => {
  assert.equal((await request(app).post('/api/admin/courses').set(student.auth).send(newCourse())).status, 403);
  assert.equal((await request(app).get('/api/admin/reports').set(student.auth)).status, 403);
  assert.equal((await request(app).get('/api/admin/courses/1/enrollments').set(student.auth)).status, 403);
});

test('validare la creare: capacitate 0, perioadă inversată -> 400', async () => {
  const bad1 = await request(app).post('/api/admin/courses').set(admin.auth).send({ ...newCourse(), capacity: 0 });
  assert.equal(bad1.status, 400);
  const c = newCourse();
  const bad2 = await request(app).post('/api/admin/courses').set(admin.auth)
    .send({ ...c, enrollStart: c.enrollEnd, enrollEnd: c.enrollStart });
  assert.equal(bad2.status, 400);
});

test('adminul modifică titlul și perioada', async () => {
  const course = await makeCourse({ title: 'De modificat' });
  const res = await request(app).put(`/api/admin/courses/${course.id}`).set(admin.auth)
    .send({ title: 'Modificat', enrollEnd: new Date(Date.now() + 5 * day).toISOString() });
  assert.equal(res.status, 200);
  assert.equal(res.body.title, 'Modificat');
  assert.equal((await request(app).put('/api/admin/courses/99999').set(admin.auth).send({ title: 'Xyz' })).status, 404);
});

test('raportul CSV: adminul îl descarcă, studentul primește 403', async () => {
  const res = await request(app).get('/api/admin/reports.csv').set(admin.auth);
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /text\/csv/);
  const lines = res.text.split('\n');
  assert.equal(lines[0], 'id,title,capacity,active,waitlisted,occupancy');
  assert.ok(lines.some((l) => l.includes('Curs 01') && l.endsWith(',100')));

  assert.equal((await request(app).get('/api/admin/reports.csv').set(student.auth)).status, 403);
});

test('CSV: valorile cu virgulă sau ghilimele sunt puse între ghilimele', () => {
  assert.equal(csvValue('Web, React'), '"Web, React"');
  assert.equal(csvValue('Curs "nou"'), '"Curs ""nou"""');
  assert.equal(csvValue(25), '25');
  assert.equal(csvValue(null), '');
});

test('raportul de ocupare', async () => {
  const res = await request(app).get('/api/admin/reports').set(admin.auth);
  assert.equal(res.status, 200);
  const full = res.body.find((r) => r.title === 'Curs 01');
  assert.equal(full.occupancy, 100);
  assert.equal(full.waitlisted, 0);
});
