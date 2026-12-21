// O eroare "cunoscută", cu cod HTTP și cod scurt pentru interfață
export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Middleware Express: toate erorile ajung aici și au același format
// { "error": { "code": "...", "message": "..." } }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  // regulile din baza de date au oprit operația (index unic / trigger de capacitate)
  // (Sequelize raportează și triggerul ca "constraint", deci verificăm întâi mesajul original)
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
  // eroare neașteptată: o scriem în consolă, dar NU trimitem detalii interne clientului
  console.error('[eroare]', err.message);
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Eroare internă' } });
}
