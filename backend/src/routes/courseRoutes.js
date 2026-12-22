import { Router } from 'express';
import { Op } from 'sequelize';
import { Course, Enrollment } from '../models.js';
import { AppError } from '../errors.js';
import { requireAuth, requireRole } from '../auth.js';
import { enroll, waitlistPosition } from '../enrollmentService.js';
import { getCached, setCached } from '../cache.js';

const router = Router();
router.use(requireAuth);

const SORT_FIELDS = ['title', 'teacher', 'capacity', 'enrollEnd', 'createdAt'];

// ?search=&sort=&order=&page=&limit=&available=
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
    const sort = SORT_FIELDS.includes(req.query.sort) ? req.query.sort : 'title';
    const order = req.query.order === 'desc' ? 'DESC' : 'ASC';

    const where = {};
    if (req.query.search) {
      where[Op.or] = [
        { title: { [Op.like]: `%${req.query.search}%` } },
        { teacher: { [Op.like]: `%${req.query.search}%` } }
      ];
    }
    if (req.query.available === 'true') {
      where.enrolledCount = { [Op.lt]: Course.sequelize.col('capacity') };
    }

    const key = JSON.stringify([req.query.search, req.query.available, sort, order, page, limit]);
    const cached = getCached(key);
    if (cached) return res.json(cached);

    const { rows, count } = await Course.findAndCountAll({
      where, order: [[sort, order], ['id', 'ASC']], limit, offset: (page - 1) * limit
    });
    const result = { items: rows, total: count, page, limit };
    setCached(key, result);
    res.json(result);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const course = await Course.findByPk(req.params.id);
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Cursul nu există');

    // cati asteapta + inscrierea studentului logat (daca are)
    const waitlisted = await Enrollment.count({ where: { courseId: course.id, status: 'WAITLISTED' } });
    const mine = await Enrollment.findOne({
      where: { courseId: course.id, studentId: req.user.id, status: ['ACTIVE', 'WAITLISTED'] }
    });
    const myEnrollment = mine
      ? { id: mine.id, status: mine.status, waitlistPosition: mine.status === 'WAITLISTED' ? await waitlistPosition(mine) : null }
      : null;

    res.json({ ...course.toJSON(), waitlisted, myEnrollment });
  } catch (err) { next(err); }
});

router.post('/:id/enroll', requireRole('STUDENT'), async (req, res, next) => {
  try {
    const courseId = parseInt(req.params.id);
    if (!courseId) throw new AppError(400, 'VALIDATION', 'Id curs invalid');
    const enrollment = await enroll(req.user.id, courseId);
    res.status(201).json(enrollment);
  } catch (err) { next(err); }
});

export default router;
