// Pachetul CON: 20 de cereri SIMULTANE pentru ultimul loc.
// Verificăm atât răspunsurile HTTP, cât și starea finală din baza de date.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, resetDb, closeDb, makeUser, makeCourse, Course, Enrollment } from './helpers.js';

before(resetDb);
after(closeDb);

test('CON: 20 studenți, 1 loc -> exact 1 ACTIVE, 19 pe lista de așteptare, fără supraalocare', async () => {
  const course = await makeCourse({ capacity: 1 });
  const students = [];
  for (let i = 0; i < 20; i++) students.push(await makeUser());

  // toate cererile pornesc în același timp
  const responses = await Promise.all(
    students.map((s) => request(app).post(`/api/courses/${course.id}/enroll`).set(s.auth))
  );

  // 1. răspunsurile
  assert.ok(responses.every((r) => r.status === 201), 'toate cererile trebuie să reușească (loc sau așteptare)');
  assert.equal(responses.filter((r) => r.body.status === 'ACTIVE').length, 1);
  assert.equal(responses.filter((r) => r.body.status === 'WAITLISTED').length, 19);

  // 2. starea din baza de date
  const active = await Enrollment.count({ where: { courseId: course.id, status: 'ACTIVE' } });
  const fresh = await Course.findByPk(course.id);
  assert.equal(active, 1);
  assert.equal(fresh.enrolledCount, 1);
  assert.ok(fresh.enrolledCount <= fresh.capacity);
});

test('CON: 20 cereri simultane de la ACELAȘI student -> o singură înscriere', async () => {
  const course = await makeCourse({ capacity: 5 });
  const s = await makeUser();
  const responses = await Promise.all(
    Array.from({ length: 20 }, () => request(app).post(`/api/courses/${course.id}/enroll`).set(s.auth))
  );
  assert.equal(responses.filter((r) => r.status === 201).length, 1);
  assert.equal(responses.filter((r) => r.status === 409).length, 19);
  assert.equal(await Enrollment.count({ where: { courseId: course.id, studentId: s.user.id } }), 1);
  assert.equal((await Course.findByPk(course.id)).enrolledCount, 1);
});

test('CON: 30 studenți pe 10 locuri -> exact 10 ACTIVE', async () => {
  const course = await makeCourse({ capacity: 10 });
  const students = [];
  for (let i = 0; i < 30; i++) students.push(await makeUser());
  await Promise.all(students.map((s) => request(app).post(`/api/courses/${course.id}/enroll`).set(s.auth)));
  assert.equal(await Enrollment.count({ where: { courseId: course.id, status: 'ACTIVE' } }), 10);
  assert.equal((await Course.findByPk(course.id)).enrolledCount, 10);
});
