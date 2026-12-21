// Rute pentru înscrierile studentului logat
import { Router } from 'express';
import { Course, Enrollment } from '../models.js';
import { requireAuth } from '../auth.js';
import { cancel } from '../enrollmentService.js';

const router = Router();
router.use(requireAuth);

// GET /api/enrollments/me -> înscrierile mele (cu datele cursului)
router.get('/me', async (req, res, next) => {
  try {
    const list = await Enrollment.findAll({
      where: { studentId: req.user.id },
      include: { model: Course, attributes: ['id', 'title', 'teacher', 'enrollStart', 'enrollEnd'] },
      order: [['createdAt', 'DESC']]
    });
    res.json(list);
  } catch (err) { next(err); }
});

// POST /api/enrollments/:id/cancel -> studentul (doar pe ale lui) sau adminul
router.post('/:id/cancel', async (req, res, next) => {
  try {
    const enrollment = await cancel(req.user, parseInt(req.params.id) || 0);
    res.json(enrollment);
  } catch (err) { next(err); }
});

export default router;
