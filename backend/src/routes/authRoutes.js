// Rute pentru cont: înregistrare student, login, "cine sunt eu"
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models.js';
import { AppError } from '../errors.js';
import { createToken, requireAuth } from '../auth.js';
import { requireEmail, requireString } from '../validation.js';

const router = Router();

// datele pe care le trimitem despre un utilizator (FĂRĂ parolă)
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

// Oricine își poate face cont, dar DOAR de student (adminii se creează din seed)
router.post('/register', async (req, res, next) => {
  try {
    const name = requireString(req.body.name, 'name', { min: 3, max: 100 });
    const email = requireEmail(req.body.email);
    const password = requireString(req.body.password, 'password', { min: 6, max: 100 });
    if (await User.findOne({ where: { email } })) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Există deja un cont cu acest email');
    }
    const passwordHash = await bcrypt.hash(password, 10); // parola NU se salvează în clar
    const user = await User.create({ name, email, passwordHash, role: 'STUDENT' });
    res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (err) { next(err); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = requireEmail(req.body.email);
    const password = requireString(req.body.password, 'password', { max: 100 });
    const user = await User.findOne({ where: { email } });
    // același mesaj dacă emailul sau parola e greșită (nu dezvăluim ce conturi există)
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError(401, 'BAD_CREDENTIALS', 'Email sau parolă greșită');
    }
    res.json({ token: createToken(user), user: publicUser(user) });
  } catch (err) { next(err); }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Contul nu mai există');
    res.json(publicUser(user));
  } catch (err) { next(err); }
});

export default router;
