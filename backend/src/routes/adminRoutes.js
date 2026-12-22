// Rute doar pentru administratori: gestionare cursuri, capacități, perioade, rapoarte
import { Router } from 'express';
import { Course, Enrollment, User } from '../models.js';
import { AppError } from '../errors.js';
import { requireAuth, requireRole } from '../auth.js';
import { validateCourse } from '../validation.js';
import { changeCapacity } from '../enrollmentService.js';
import { sequelize } from '../db.js';
import { clearCache } from '../cache.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN')); // verificare pe server pentru TOATE rutele de aici

function checkPeriod(start, end) {
  if (start >= end) throw new AppError(400, 'VALIDATION', 'Data de început trebuie să fie înainte de data de sfârșit');
}

// Creare curs
router.post('/courses', async (req, res, next) => {
  try {
    const data = validateCourse(req.body);
    checkPeriod(data.enrollStart, data.enrollEnd);
    const course = await Course.create(data);
    clearCache(); // lista de cursuri s-a schimbat
    res.status(201).json(course);
  } catch (err) { next(err); }
});

// Modificare curs (titlu, profesor, descriere, perioadă, capacitate)
router.put('/courses/:id', async (req, res, next) => {
  try {
    const course = await Course.findByPk(req.params.id);
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Cursul nu există');
    const { capacity, ...data } = validateCourse(req.body, { partial: true });
    checkPeriod(data.enrollStart || course.enrollStart, data.enrollEnd || course.enrollEnd);
    await course.update(data);
    clearCache();
    // capacitatea are reguli proprii (nu sub nr. de înscriși + promovare din așteptare)
    const result = capacity !== undefined ? await changeCapacity(course.id, capacity) : course;
    res.json(result);
  } catch (err) { next(err); }
});

// Lista înscrierilor la un curs (cu numele studenților)
router.get('/courses/:id/enrollments', async (req, res, next) => {
  try {
    const list = await Enrollment.findAll({
      where: { courseId: req.params.id },
      include: { model: User, as: 'student', attributes: ['id', 'name', 'email'] },
      order: [['createdAt', 'ASC']]
    });
    res.json(list);
  } catch (err) { next(err); }
});

// Raport: pentru fiecare curs - capacitate, înscriși activi, câți așteaptă, grad de ocupare
async function getReport() {
  const [rows] = await sequelize.query(`
    SELECT c.id, c.title, c.capacity, c.enrolledCount AS active,
           (SELECT COUNT(*) FROM Enrollments e WHERE e.courseId = c.id AND e.status = 'WAITLISTED') AS waitlisted,
           ROUND(100.0 * c.enrolledCount / c.capacity, 1) AS occupancy
    FROM Courses c ORDER BY occupancy DESC, c.title ASC
  `);
  return rows;
}

router.get('/reports', async (req, res, next) => {
  try {
    res.json(await getReport());
  } catch (err) { next(err); }
});

// Valoare pentru o celulă CSV: între ghilimele dacă are virgulă, ghilimele sau rând nou
export function csvValue(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Același raport, descărcat ca fișier CSV (se deschide în Excel)
router.get('/reports.csv', async (req, res, next) => {
  try {
    const rows = await getReport();
    const header = 'id,title,capacity,active,waitlisted,occupancy';
    const lines = rows.map((r) =>
      [r.id, r.title, r.capacity, r.active, r.waitlisted, r.occupancy].map(csvValue).join(',')
    );
    res.type('text/csv');
    res.attachment('raport-ocupare.csv');
    res.send([header, ...lines].join('\n'));
  } catch (err) { next(err); }
});

export default router;
