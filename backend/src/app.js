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
  // cors doar pentru frontend
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/enrollments', enrollmentRoutes);
  app.use('/api/admin', adminRoutes);

  // in productie serverul trimite si frontend/dist
  // trebuie pus inainte de 404
  if (process.env.NODE_ENV === 'production') {
    const dist = path.resolve('../frontend/dist');
    app.use(express.static(dist));
    app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruta nu există' } }));
  app.use(errorHandler);
  return app;
}
