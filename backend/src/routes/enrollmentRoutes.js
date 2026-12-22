import { Router } from 'express';
import { Course, Enrollment } from '../models.js';
import { requireAuth } from '../auth.js';
import { cancel, waitlistPosition } from '../enrollmentService.js';

const router = Router();
router.use(requireAuth);

// inscrierile mele + pozitia pe lista de asteptare
router.get('/me', async (req, res, next) => {
  try {
    const list = await Enrollment.findAll({
      where: { studentId: req.user.id },
      include: { model: Course, attributes: ['id', 'title', 'teacher', 'enrollStart', 'enrollEnd'] },
      order: [['createdAt', 'DESC']]
    });
    const result = [];
    for (const e of list) {
      const position = e.status === 'WAITLISTED' ? await waitlistPosition(e) : null;
      result.push({ ...e.toJSON(), waitlistPosition: position });
    }
    res.json(result);
  } catch (err) { next(err); }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const enrollment = await cancel(req.user, parseInt(req.params.id) || 0);
    res.json(enrollment);
  } catch (err) { next(err); }
});

export default router;
