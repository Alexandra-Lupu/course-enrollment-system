import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, resetDb, closeDb, makeUser, makeCourse, Course, Enrollment, sequelize } from './helpers.js';

before(resetDb);
after(closeDb);

const enroll = (s, courseId) => request(app).post(`/api/courses/${courseId}/enroll`).set(s.auth);
const cancel = (s, id) => request(app).post(`/api/enrollments/${id}/cancel`).set(s.auth);

test('flux complet: loc, listă de așteptare, anulare și promovare automată', async () => {
  const course = await makeCourse({ capacity: 1 });
  const ana = await makeUser(); const bogdan = await makeUser();

  const r1 = await enroll(ana, course.id);
  assert.equal(r1.status, 201);
  assert.equal(r1.body.status, 'ACTIVE');

  const r2 = await enroll(bogdan, course.id);
  assert.equal(r2.body.status, 'WAITLISTED');

  const r3 = await cancel(ana, r1.body.id);
  assert.equal(r3.status, 200);
  assert.equal(r3.body.status, 'CANCELLED');

  const bogdanNow = await Enrollment.findByPk(r2.body.id);
  assert.equal(bogdanNow.status, 'ACTIVE');
  assert.equal((await Course.findByPk(course.id)).enrolledCount, 1);

  const mine = await request(app).get('/api/enrollments/me').set(bogdan.auth);
  assert.equal(mine.body[0].Course.id, course.id);
});

test('poziția pe lista de așteptare scade când cineva din față pleacă', async () => {
  const course = await makeCourse({ capacity: 1 });
  const ana = await makeUser(); const bogdan = await makeUser();
  const carmen = await makeUser(); const dan = await makeUser();
  const position = async (s) => (await request(app).get('/api/enrollments/me').set(s.auth)).body[0].waitlistPosition;

  const a = await enroll(ana, course.id);
  const b = await enroll(bogdan, course.id);
  await enroll(carmen, course.id);
  await enroll(dan, course.id);
  assert.equal(await position(ana), null);
  assert.equal(await position(bogdan), 1);
  assert.equal(await position(carmen), 2);
  assert.equal(await position(dan), 3);

  await cancel(bogdan, b.body.id);
  assert.equal(await position(carmen), 1);
  assert.equal(await position(dan), 2);

  await cancel(ana, a.body.id);
  assert.equal(await position(carmen), null);
  assert.equal(await position(dan), 1);
});

test('același student de două ori la același curs -> 409', async () => {
  const course = await makeCourse(); const s = await makeUser();
  await enroll(s, course.id);
  const again = await enroll(s, course.id);
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'ALREADY_ENROLLED');
});

test('după anulare, studentul se poate reînscrie', async () => {
  const course = await makeCourse(); const s = await makeUser();
  const first = await enroll(s, course.id);
  await cancel(s, first.body.id);
  assert.equal((await enroll(s, course.id)).status, 201);
});

test('în afara perioadei de înscriere -> 409 (înscriere și anulare)', async () => {
  const closed = await makeCourse({ open: false }); const s = await makeUser();
  const res = await enroll(s, closed.id);
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'WINDOW_CLOSED');

  const course = await makeCourse(); const e = await enroll(s, course.id);
  await course.update({ enrollEnd: new Date(Date.now() - 1000), enrollStart: new Date(Date.now() - 5000) });
  assert.equal((await cancel(s, e.body.id)).body.error.code, 'WINDOW_CLOSED');
});

test('curs inexistent sau id invalid', async () => {
  const s = await makeUser();
  assert.equal((await enroll(s, 99999)).status, 404);
  assert.equal((await enroll(s, 'abc')).status, 400);
  assert.equal((await cancel(s, 99999)).status, 404);
});

test('adminul nu se poate înscrie (operație doar pentru studenți) -> 403', async () => {
  const course = await makeCourse(); const admin = await makeUser('ADMIN');
  assert.equal((await enroll(admin, course.id)).status, 403);
});

test('un student NU poate anula înscrierea altui student -> 403', async () => {
  const course = await makeCourse(); const a = await makeUser(); const b = await makeUser();
  const e = await enroll(a, course.id);
  const res = await cancel(b, e.body.id);
  assert.equal(res.status, 403);
  assert.equal((await Enrollment.findByPk(e.body.id)).status, 'ACTIVE');
});

test('anulare repetată -> 409 tranziție invalidă', async () => {
  const course = await makeCourse(); const s = await makeUser();
  const e = await enroll(s, course.id);
  await cancel(s, e.body.id);
  const again = await cancel(s, e.body.id);
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'INVALID_TRANSITION');
});

test('anularea unei înscrieri din așteptare nu schimbă locurile', async () => {
  const course = await makeCourse({ capacity: 1 }); const a = await makeUser(); const b = await makeUser();
  await enroll(a, course.id);
  const w = await enroll(b, course.id);
  await cancel(b, w.body.id);
  assert.equal((await Course.findByPk(course.id)).enrolledCount, 1);
});

test('adminul anulează oricând; capacitatea nu poate scădea sub cei înscriși', async () => {
  const course = await makeCourse({ capacity: 2 }); const admin = await makeUser('ADMIN');
  const a = await makeUser(); const b = await makeUser();
  await enroll(a, course.id); const eb = await enroll(b, course.id);

  const low = await request(app).put(`/api/admin/courses/${course.id}`).set(admin.auth).send({ capacity: 1 });
  assert.equal(low.status, 409);
  assert.equal(low.body.error.code, 'CAPACITY_TOO_LOW');

  await course.update({ enrollEnd: new Date(Date.now() - 1000), enrollStart: new Date(Date.now() - 5000) });
  assert.equal((await cancel(admin, eb.body.id)).status, 200);

  const list = await request(app).get(`/api/admin/courses/${course.id}/enrollments`).set(admin.auth);
  assert.equal(list.body.length, 2);
  assert.ok(list.body[0].student.name);
});

test('creșterea capacității promovează automat din lista de așteptare', async () => {
  const course = await makeCourse({ capacity: 1 }); const admin = await makeUser('ADMIN');
  const a = await makeUser(); const b = await makeUser(); const c = await makeUser();
  await enroll(a, course.id);
  const eb = await enroll(b, course.id); const ec = await enroll(c, course.id);

  const res = await request(app).put(`/api/admin/courses/${course.id}`).set(admin.auth).send({ capacity: 3 });
  assert.equal(res.status, 200);
  assert.equal(res.body.enrolledCount, 3);
  assert.equal((await Enrollment.findByPk(eb.body.id)).status, 'ACTIVE');
  assert.equal((await Enrollment.findByPk(ec.body.id)).status, 'ACTIVE');
});

// invariante verificate direct in baza de date

test('baza de date refuză enrolledCount > capacity (trigger)', async () => {
  const course = await makeCourse({ capacity: 1 });
  await assert.rejects(
    sequelize.query('UPDATE Courses SET enrolledCount = 2 WHERE id = ?', { replacements: [course.id] }),
    (err) => err.parent.message.includes('CAPACITY_VIOLATION')
  );
  assert.equal((await Course.findByPk(course.id)).enrolledCount, 0);
});

test('baza de date refuză două înscrieri deschise pentru același student și curs (index unic)', async () => {
  const course = await makeCourse(); const s = await makeUser();
  await Enrollment.create({ studentId: s.user.id, courseId: course.id, status: 'ACTIVE' });
  await assert.rejects(
    Enrollment.create({ studentId: s.user.id, courseId: course.id, status: 'WAITLISTED' }),
    (err) => err.name === 'SequelizeUniqueConstraintError'
  );
  // o inscriere anulata in plus e permisa
  await Enrollment.create({ studentId: s.user.id, courseId: course.id, status: 'CANCELLED' });
});
