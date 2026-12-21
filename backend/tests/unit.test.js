// Teste de UNITATE pentru regulile de business (fără HTTP)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, isWindowOpen } from '../src/enrollmentService.js';
import { requireEmail, requireInt, requireDate, validateCourse } from '../src/validation.js';
import { errorHandler, AppError } from '../src/errors.js';

test('mașina de stări: tranziții permise', () => {
  assert.equal(canTransition('WAITLISTED', 'ACTIVE'), true);
  assert.equal(canTransition('WAITLISTED', 'CANCELLED'), true);
  assert.equal(canTransition('ACTIVE', 'CANCELLED'), true);
});

test('mașina de stări: tranziții interzise', () => {
  assert.equal(canTransition('CANCELLED', 'ACTIVE'), false);
  assert.equal(canTransition('ACTIVE', 'WAITLISTED'), false);
  assert.equal(canTransition('CANCELLED', 'CANCELLED'), false);
  assert.equal(canTransition('NECUNOSCUT', 'ACTIVE'), false);
});

test('perioada de înscriere: înainte, în timpul și după', () => {
  const course = { enrollStart: '2026-01-10', enrollEnd: '2026-01-20' };
  assert.equal(isWindowOpen(course, new Date('2026-01-05')), false);
  assert.equal(isWindowOpen(course, new Date('2026-01-15')), true);
  assert.equal(isWindowOpen(course, new Date('2026-01-25')), false);
});

test('validare: email, număr, dată', () => {
  assert.equal(requireEmail(' Ana@Test.RO '), 'ana@test.ro');
  assert.throws(() => requireEmail('fara-arond'), /Email invalid/);
  assert.equal(requireInt('5', 'x'), 5);
  assert.throws(() => requireInt('2.5', 'x'));
  assert.throws(() => requireInt(0, 'x'));
  assert.throws(() => requireDate('nu-e-data', 'd'));
  assert.throws(() => requireDate(undefined, 'd'));
});

test('validare curs: complet vs parțial', () => {
  assert.throws(() => validateCourse({ title: 'Ab' }), /title/);
  const partial = validateCourse({ capacity: 10 }, { partial: true });
  assert.deepEqual(partial, { capacity: 10 });
});

// mic "res" fals ca să testăm middleware-ul de erori
function fakeRes() {
  return { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
}

test('erori: formatul este mereu { error: { code, message } }', () => {
  const r1 = fakeRes(); errorHandler(new AppError(404, 'NOT_FOUND', 'x'), {}, r1);
  assert.equal(r1.code, 404); assert.equal(r1.body.error.code, 'NOT_FOUND');

  const r2 = fakeRes(); errorHandler({ type: 'entity.parse.failed' }, {}, r2);
  assert.equal(r2.code, 400);

  const r3 = fakeRes(); errorHandler({ name: 'SequelizeUniqueConstraintError' }, {}, r3);
  assert.equal(r3.code, 409);

  const r4 = fakeRes(); errorHandler(new Error('SQLITE_CONSTRAINT: CAPACITY_VIOLATION'), {}, r4);
  assert.equal(r4.body.error.code, 'CAPACITY_VIOLATION');

  const orig = console.error; console.error = () => {};
  const r5 = fakeRes(); errorHandler(new Error('ceva intern secret'), {}, r5);
  console.error = orig;
  assert.equal(r5.code, 500);
  assert.equal(r5.body.error.message, 'Eroare internă'); // nu dezvăluim detalii interne
});
