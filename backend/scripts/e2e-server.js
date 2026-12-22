// server pentru testele e2e (baza mica, port 3100)
import { execSync } from 'node:child_process';

process.env.DB_FILE = './e2e.sqlite';
process.env.SEED_STUDENTS = '50';
process.env.PORT = '3100';
process.env.NODE_ENV = 'production';
process.env.EMAIL_SERVICE_URL = '';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secret-doar-pentru-e2e';

execSync('node scripts/seed.js', { stdio: 'inherit', env: process.env });
await import('../src/server.js');
