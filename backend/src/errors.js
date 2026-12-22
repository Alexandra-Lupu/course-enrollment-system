export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// toate erorile au formatul { error: { code, message } }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  // erori din baza de date (trigger / index unic)
  const dbMessage = String(err.parent?.message || err.message);
  if (dbMessage.includes('CAPACITY_VIOLATION')) {
    return res.status(409).json({ error: { code: 'CAPACITY_VIOLATION', message: 'Capacitatea cursului ar fi depășită' } });
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Înregistrarea există deja' } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'JSON invalid' } });
  }
  // nu trimitem detalii interne clientului
  console.error('[eroare]', err.message);
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Eroare internă' } });
}
