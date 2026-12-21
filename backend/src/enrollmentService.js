// Regulile de business pentru înscrieri (partea cea mai importantă a proiectului)
import { Op, Transaction } from 'sequelize';
import { sequelize } from './db.js';
import { Course, Enrollment, User } from './models.js';
import { AppError } from './errors.js';
import { sendEmail } from './notifier.js';
import { clearCache } from './cache.js';

// Mașina de stări a unei înscrieri: din ce stare în ce stare se poate trece
export const TRANSITIONS = {
  WAITLISTED: ['ACTIVE', 'CANCELLED'], // promovat când se eliberează un loc / anulat de student
  ACTIVE: ['CANCELLED'],               // anulat de student sau de admin
  CANCELLED: []                        // stare finală
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

// Regula: operațiile se fac doar în perioada de înscriere a cursului
export function isWindowOpen(course, now = new Date()) {
  return now >= new Date(course.enrollStart) && now <= new Date(course.enrollEnd);
}

// Tranzacțiile de scriere rulează PE RÂND (o coadă simplă de promisiuni).
// De ce: SQLite acceptă oricum un singur "scriitor" o dată. Fără coadă, 20 de cereri simultane
// așteaptă toate lacătul și blochează firele interne ale Node (threadpool) -> erori SQLITE_BUSY.
// IMMEDIATE = tranzacția ia lacătul de scriere de la început (nu la mijloc).
// Garanția finală rămâne în baza de date: UPDATE condiționat + trigger + index unic.
let queue = Promise.resolve();
function tx(fn) {
  const run = queue
    .then(() => sequelize.transaction({ type: Transaction.TYPES.IMMEDIATE }, fn))
    .then((result) => { clearCache(); return result; }); // locurile s-au schimbat -> golim cache-ul listei
  queue = run.catch(() => {}); // o eroare nu oprește coada
  return run;
}

// Ocupă un loc DOAR dacă mai există locuri: o singură comandă SQL, atomică.
// UPDATE Courses SET enrolledCount = enrolledCount + 1 WHERE id = ? AND enrolledCount < capacity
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

// Student se înscrie la un curs. Primește loc (ACTIVE) sau intră pe lista de așteptare (WAITLISTED).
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

// Anulează o înscriere. Studentul își poate anula doar înscrierile lui, în perioada de înscriere.
// Adminul poate anula orice înscriere, oricând.
// Dacă se eliberează un loc, primul de pe lista de așteptare este promovat automat.
export async function cancel(user, enrollmentId) {
  let promoted = null;
  const result = await tx(async (transaction) => {
    const enrollment = await Enrollment.findByPk(enrollmentId, { include: Course, transaction });
    if (!enrollment) throw new AppError(404, 'NOT_FOUND', 'Înscrierea nu există');

    const isAdmin = user.role === 'ADMIN';
    // autorizare pe obiect: un student nu poate atinge înscrierea altui student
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

  // notificarea se trimite DUPĂ ce tranzacția s-a salvat; dacă serviciul extern cade, nu contează
  if (promoted) {
    const student = await User.findByPk(promoted.studentId);
    await sendEmail(student.email, 'Ai primit un loc!', `Ai fost mutat de pe lista de așteptare la cursul #${promoted.courseId}.`);
  }
  return result;
}

// Primul venit pe lista de așteptare primește locul liber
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

// Adminul schimbă capacitatea. Regulă: nu poate coborî sub numărul de înscrieri active.
// Dacă o crește, promovează automat studenți de pe lista de așteptare.
export async function changeCapacity(courseId, capacity) {
  return tx(async (transaction) => {
    const course = await Course.findByPk(courseId, { transaction });
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Cursul nu există');
    if (capacity < course.enrolledCount) {
      throw new AppError(409, 'CAPACITY_TOO_LOW', `Există deja ${course.enrolledCount} înscrieri active`);
    }
    course.capacity = capacity;
    await course.save({ transaction });
    while (await promoteFromWaitlist(courseId, transaction)) { /* promovăm cât timp sunt locuri */ }
    return course.reload({ transaction });
  });
}
