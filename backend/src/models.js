// Modelele (tabelele) aplicației
import { DataTypes } from 'sequelize';
import { sequelize } from './db.js';

// Utilizator: student sau administrator
export const User = sequelize.define('User', {
  name: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.ENUM('STUDENT', 'ADMIN'), allowNull: false, defaultValue: 'STUDENT' }
});

// Curs opțional cu locuri limitate și perioadă de înscriere
export const Course = sequelize.define('Course', {
  title: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  teacher: { type: DataTypes.STRING, allowNull: false },
  capacity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
  // câte înscrieri ACTIVE are cursul (ținut la zi în aceeași tranzacție cu înscrierea)
  enrolledCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  enrollStart: { type: DataTypes.DATE, allowNull: false },
  enrollEnd: { type: DataTypes.DATE, allowNull: false }
}, {
  indexes: [{ fields: ['title'] }, { fields: ['enrollEnd'] }]
});

// Înscriere: legătura student - curs, cu o stare
// Stări: ACTIVE (are loc), WAITLISTED (pe lista de așteptare), CANCELLED (anulată)
export const Enrollment = sequelize.define('Enrollment', {
  status: { type: DataTypes.ENUM('ACTIVE', 'WAITLISTED', 'CANCELLED'), allowNull: false }
}, {
  indexes: [
    // INVARIANTĂ în baza de date: un student are cel mult o înscriere activă/în așteptare la un curs
    { unique: true, fields: ['studentId', 'courseId'], where: { status: ['ACTIVE', 'WAITLISTED'] }, name: 'one_open_enrollment' },
    { fields: ['courseId', 'status', 'createdAt'] }
  ]
});

// Relații (chei străine)
User.hasMany(Enrollment, { foreignKey: { name: 'studentId', allowNull: false }, onDelete: 'CASCADE' });
Enrollment.belongsTo(User, { as: 'student', foreignKey: 'studentId' });
Course.hasMany(Enrollment, { foreignKey: { name: 'courseId', allowNull: false }, onDelete: 'CASCADE' });
Enrollment.belongsTo(Course, { foreignKey: 'courseId' });
