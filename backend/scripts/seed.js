// Date de test: 1 admin, 10.000 studenți fictivi, 60 de cursuri.
// Rulare: npm run seed   (ȘTERGE baza existentă și o recreează)
import bcrypt from 'bcryptjs';
import { initDb, sequelize } from '../src/db.js';
import { User, Course } from '../src/models.js';

const STUDENTS = Number(process.env.SEED_STUDENTS || 10000);
const COURSES = 60;

await initDb({ reset: true });

// aceeași parolă pentru toți (hash calculat o singură dată, ca seed-ul să fie rapid)
const hash = await bcrypt.hash('parola123', 10);

await User.create({ name: 'Administrator', email: 'admin@test.ro', passwordHash: hash, role: 'ADMIN' });

const students = [];
for (let i = 1; i <= STUDENTS; i++) {
  students.push({ name: `Student ${i}`, email: `student${i}@test.ro`, passwordHash: hash, role: 'STUDENT' });
}
await User.bulkCreate(students);

const topics = ['Programare web', 'Baze de date', 'Inteligență artificială', 'Securitate', 'Cloud',
  'Analiza datelor', 'Grafică', 'Aplicații mobile', 'Blockchain', 'Rețele'];
const teachers = ['Popescu Ion', 'Ionescu Maria', 'Georgescu Ana', 'Dumitrescu Dan', 'Stan Elena'];
const now = Date.now();
const day = 24 * 3600 * 1000;

const courses = [];
for (let i = 1; i <= COURSES; i++) {
  courses.push({
    title: `${topics[i % topics.length]} ${Math.ceil(i / topics.length)}`,
    description: `Curs opțional numărul ${i}`,
    teacher: teachers[i % teachers.length],
    capacity: 20 + (i % 5) * 10,
    // primele 50 sunt deschise acum; ultimele 10 au perioada viitoare
    enrollStart: new Date(i <= 50 ? now - day : now + 10 * day),
    enrollEnd: new Date(i <= 50 ? now + 30 * day : now + 40 * day)
  });
}
// un curs special cu 1 loc, folosit în demonstrația de concurență
courses.push({ title: 'Curs cu un singur loc', description: 'Pentru testul CON', teacher: 'Popescu Ion',
  capacity: 1, enrollStart: new Date(now - day), enrollEnd: new Date(now + 30 * day) });
await Course.bulkCreate(courses);

console.log(`Seed gata: 1 admin, ${STUDENTS} studenți, ${courses.length} cursuri.`);
console.log('Login admin: admin@test.ro / parola123   |   student: student1@test.ro / parola123');
await sequelize.close();
