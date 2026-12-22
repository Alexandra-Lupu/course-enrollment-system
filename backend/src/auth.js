import jwt from 'jsonwebtoken';
import { AppError } from './errors.js';

const SECRET = () => {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET lipsește din .env');
  return s;
};

export function createToken(user) {
  // in token doar id si rol
  return jwt.sign({ id: user.id, role: user.role }, SECRET(), { expiresIn: '8h' });
}

// verifica tokenul din header-ul Authorization
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError(401, 'UNAUTHENTICATED', 'Trebuie să fii autentificat'));
  try {
    req.user = jwt.verify(token, SECRET());
    next();
  } catch {
    next(new AppError(401, 'UNAUTHENTICATED', 'Token invalid sau expirat'));
  }
}

// ex: requireRole('ADMIN')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Nu ai drepturi pentru această operație'));
    }
    next();
  };
}
