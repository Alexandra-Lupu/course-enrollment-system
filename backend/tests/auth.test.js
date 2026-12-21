// Teste de INTEGRARE pentru autentificare (HTTP + bază de date)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, resetDb, closeDb, User } from './helpers.js';

before(resetDb);
after(closeDb);

test('înregistrare student -> primește token, parola nu e salvată în clar', async () => {
  const res = await request(app).post('/api/auth/register')
    .send({ name: 'Ana Pop', email: 'ana@test.ro', password: 'parola123' });
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.role, 'STUDENT');
  assert.equal(res.body.user.passwordHash, undefined); // nu trimitem hash-ul

  const saved = await User.findOne({ where: { email: 'ana@test.ro' } });
  assert.notEqual(saved.passwordHash, 'parola123');
});

test('nu te poți înregistra ca ADMIN', async () => {
  const res = await request(app).post('/api/auth/register')
    .send({ name: 'Hacker', email: 'h@test.ro', password: 'parola123', role: 'ADMIN' });
  assert.equal(res.body.user.role, 'STUDENT');
});

test('email deja folosit -> 409', async () => {
  const res = await request(app).post('/api/auth/register')
    .send({ name: 'Ana Pop', email: 'ana@test.ro', password: 'parola123' });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'EMAIL_TAKEN');
});

test('date invalide la înregistrare -> 400', async () => {
  const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'x', password: '1' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION');
});

test('JSON stricat -> 400', async () => {
  const res = await request(app).post('/api/auth/login')
    .set('Content-Type', 'application/json').send('{nu e json');
  assert.equal(res.status, 400);
});

test('login corect și apoi /me', async () => {
  const login = await request(app).post('/api/auth/login').send({ email: 'ana@test.ro', password: 'parola123' });
  assert.equal(login.status, 200);
  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.email, 'ana@test.ro');
});

test('parolă greșită sau email inexistent -> același mesaj 401', async () => {
  const r1 = await request(app).post('/api/auth/login').send({ email: 'ana@test.ro', password: 'gresita' });
  const r2 = await request(app).post('/api/auth/login').send({ email: 'nimeni@test.ro', password: 'gresita' });
  assert.equal(r1.status, 401);
  assert.equal(r1.body.error.message, r2.body.error.message);
});

test('fără token sau token fals -> 401', async () => {
  assert.equal((await request(app).get('/api/auth/me')).status, 401);
  assert.equal((await request(app).get('/api/auth/me').set('Authorization', 'Bearer fals')).status, 401);
});

test('rută inexistentă -> 404 JSON', async () => {
  const res = await request(app).get('/api/nu-exista');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});
