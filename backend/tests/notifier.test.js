// Teste pentru integrarea cu serviciul extern de email: succes, eroare, timeout, neconfigurat
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { sendEmail } from '../src/notifier.js';

let server, url;
let mode = 'ok';
const received = [];

before(async () => {
  // mini-serviciu extern fals, controlat din test
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      received.push(JSON.parse(body));
      if (mode === 'slow') return setTimeout(() => res.end('{}'), 500);
      res.statusCode = mode === 'error' ? 500 : 200;
      res.end('{}');
    });
  });
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});
after(() => { server.closeAllConnections(); server.close(); });

const quiet = async (fn) => { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } };

test('neconfigurat -> nu trimite nimic', async () => {
  delete process.env.EMAIL_SERVICE_URL;
  assert.equal(await sendEmail('a@test.ro', 's', 't'), false);
});

test('serviciul răspunde OK -> true și primește datele corecte', async () => {
  process.env.EMAIL_SERVICE_URL = url; mode = 'ok';
  assert.equal(await sendEmail('a@test.ro', 'Subiect', 'Text'), true);
  assert.deepEqual(received.at(-1), { to: 'a@test.ro', subject: 'Subiect', text: 'Text' });
});

test('serviciul dă eroare 500 -> false, fără excepție', async () => {
  mode = 'error';
  assert.equal(await quiet(() => sendEmail('a@test.ro', 's', 't')), false);
});

test('serviciul e prea lent -> timeout -> false', async () => {
  mode = 'slow'; process.env.EMAIL_TIMEOUT_MS = '100';
  assert.equal(await quiet(() => sendEmail('a@test.ro', 's', 't')), false);
  delete process.env.EMAIL_TIMEOUT_MS;
});
