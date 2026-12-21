// Validări simple pentru datele primite de la client
import { AppError } from './errors.js';

export function requireString(value, field, { min = 1, max = 200 } = {}) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new AppError(400, 'VALIDATION', `Câmpul "${field}" trebuie să aibă între ${min} și ${max} caractere`);
  }
  return value.trim();
}

export function requireEmail(value) {
  const email = requireString(value, 'email', { max: 100 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, 'VALIDATION', 'Email invalid');
  }
  return email;
}

export function requireInt(value, field, { min = 1, max = 10000 } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new AppError(400, 'VALIDATION', `Câmpul "${field}" trebuie să fie un număr întreg între ${min} și ${max}`);
  }
  return n;
}

export function requireDate(value, field) {
  const d = new Date(value);
  if (value === undefined || value === null || Number.isNaN(d.getTime())) {
    throw new AppError(400, 'VALIDATION', `Câmpul "${field}" trebuie să fie o dată validă`);
  }
  return d;
}

// Validează datele unui curs (la creare toate sunt obligatorii, la modificare doar cele trimise)
export function validateCourse(body, { partial = false } = {}) {
  const data = {};
  const has = (k) => body[k] !== undefined;
  if (!partial || has('title')) data.title = requireString(body.title, 'title', { min: 3, max: 100 });
  if (!partial || has('teacher')) data.teacher = requireString(body.teacher, 'teacher', { min: 3, max: 100 });
  if (has('description')) data.description = requireString(body.description, 'description', { min: 0, max: 2000 });
  if (!partial || has('capacity')) data.capacity = requireInt(body.capacity, 'capacity', { min: 1, max: 1000 });
  if (!partial || has('enrollStart')) data.enrollStart = requireDate(body.enrollStart, 'enrollStart');
  if (!partial || has('enrollEnd')) data.enrollEnd = requireDate(body.enrollEnd, 'enrollEnd');
  return data;
}
