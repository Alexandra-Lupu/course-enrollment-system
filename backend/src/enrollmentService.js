import { Op, Transaction } from 'sequelize';
import { sequelize } from './db.js';
import { Course, Enrollment, User } from './models.js';
import { AppError } from './errors.js';
import { sendEmail } from './notifier.js';
import { clearCache } from './cache.js';

// tranzitiile permise intre stari
export const TRANSITIONS = {
  WAITLISTED: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['CANCELLED'],
  CANCELLED: [] // stare finala
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

export function isWindowOpen(course, now = new Date()) {
  return now >= new Date(course.enrollStart) && now <= new Date(course.enrollEnd);
}

// tranzactiile de scriere ruleaza pe rand (sqlite are un singur writer;
// fara coada, 20 de cereri simultane dau SQLITE_BUSY)
let queue = Promise.resolve();
function tx(fn) {
  const run = queue
    .then(() => sequelize.transaction({ type: Transaction.TYPES.IMMEDIATE }, fn))
    .then((result) => { clearCache(); return result; });
  queue = run.catch(() => {});
  return run;
}

// ocupa un loc doar daca mai sunt locuri (un singur UPDATE)
async function takeSeat(courseId, transaction) {
  const [changed] = await Course.update(
    { enrolledCount: sequelize.literal('enrolledCount + 1') },
    { where: { id: courseId, enrolledCount: { [Op.lt]: sequelize.col('capacity') } }, transaction }
  );
  return changed === 1;
}

async function freeSeat(courseId, transaction) {
  await Course.update(
    { enrolledCount: sequelize.literal('enrolledCount - 1') },
    { where: { id: courseId }, transaction }
  );
}

// ACTIVE daca e loc, altfel WAITLISTED
export async function enroll(studentId, courseId) {
  return tx(async (transaction) => {
    const course = await Course.findByPk(courseId, { transaction });
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Cursul nu există');
    if (!isWindowOpen(course)) throw new AppError(409, 'WINDOW_CLOSED', 'Perioada de înscriere nu este deschisă');

    const existing = await Enrollment.findOne({
      where: { studentId, courseId, status: ['ACTIVE', 'WAITLISTED'] }, transaction
    });
    if (existing) throw new AppError(409, 'ALREADY_ENROLLED', 'Ești deja înscris la acest curs');

    const gotSeat = await takeSeat(courseId, transaction);
    return Enrollment.create(
      { studentId, courseId, status: gotSeat ? 'ACTIVE' : 'WAITLISTED' },
      { transaction }
    );
  });
}

// studentul anuleaza doar ale lui, in perioada de inscriere; adminul oricand
export async function cancel(user, enrollmentId) {
  let promoted = null;
  const result = await tx(async (transaction) => {
    const enrollment = await Enrollment.findByPk(enrollmentId, { include: Course, transaction });
    if (!enrollment) throw new AppError(404, 'NOT_FOUND', 'Înscrierea nu există');

    const isAdmin = user.role === 'ADMIN';
    // nu poate anula inscrierea altcuiva
    if (!isAdmin && enrollment.studentId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Nu poți anula înscrierea altui student');
    }
    if (!isAdmin && !isWindowOpen(enrollment.Course)) {
      throw new AppError(409, 'WINDOW_CLOSED', 'Perioada de înscriere nu este deschisă');
    }
    if (!canTransition(enrollment.status, 'CANCELLED')) {
      throw new AppError(409, 'INVALID_TRANSITION', 'Înscrierea este deja anulată');
    }

    const wasActive = enrollment.status === 'ACTIVE';
    enrollment.status = 'CANCELLED';
    await enrollment.save({ transaction });

    if (wasActive) {
      await freeSeat(enrollment.courseId, transaction);
      promoted = await promoteFromWaitlist(enrollment.courseId, transaction);
    }
    return enrollment;
  });

  // emailul se trimite dupa commit
  if (promoted) {
    const student = await User.findByPk(promoted.studentId);
    await sendEmail(student.email, 'Ai primit un loc!', `Ai fost mutat de pe lista de așteptare la cursul #${promoted.courseId}.`);
  }
  return result;
}

// primul din lista de asteptare primeste locul
async function promoteFromWaitlist(courseId, transaction) {
  const next = await Enrollment.findOne({
    where: { courseId, status: 'WAITLISTED' },
    order: [['createdAt', 'ASC'], ['id', 'ASC']],
    transaction
  });
  if (!next) return null;
  if (!(await takeSeat(courseId, transaction))) return null;
  next.status = 'ACTIVE';
  await next.save({ transaction });
  return next;
}

// pozitia pe lista de asteptare, in ordinea promovarii (createdAt, id)
export async function waitlistPosition(enrollment) {
  const before = await Enrollment.count({
    where: {
      courseId: enrollment.courseId,
      status: 'WAITLISTED',
      [Op.or]: [
        { createdAt: { [Op.lt]: enrollment.createdAt } },
        { createdAt: enrollment.createdAt, id: { [Op.lt]: enrollment.id } }
      ]
    }
  });
  return before + 1;
}

// capacitatea nu scade sub nr. de inscrisi; daca creste, se promoveaza din asteptare
export async function changeCapacity(courseId, capacity) {
  return tx(async (transaction) => {
    const course = await Course.findByPk(courseId, { transaction });
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Cursul nu există');
    if (capacity < course.enrolledCount) {
      throw new AppError(409, 'CAPACITY_TOO_LOW', `Există deja ${course.enrolledCount} înscrieri active`);
    }
    course.capacity = capacity;
    await course.save({ transaction });
    while (await promoteFromWaitlist(courseId, transaction)) { /* cat timp sunt locuri */ }
    return course.reload({ transaction });
  });
}
