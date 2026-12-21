// Aplicația Express: middleware-uri + rute
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import enrollmentRoutes from './routes/enrollmentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler } from './errors.js';

export function createApp() {
  const app = express();
  // CORS: acceptăm cereri doar de la adresa interfeței (React)
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/enrollments', enrollmentRoutes);
  app.use('/api/admin', adminRoutes);

  // În modul producție, serverul trimite și interfața React compilată (frontend/dist).
  // Trebuie pusă ÎNAINTE de ruta 404 (bug găsit de testul end-to-end).
  if (process.env.NODE_ENV === 'production') {
    const dist = path.resolve('../frontend/dist');
    app.use(express.static(dist));
    app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruta nu există' } }));
  app.use(errorHandler);
  return app;
}
