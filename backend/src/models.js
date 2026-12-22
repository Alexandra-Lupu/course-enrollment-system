import { DataTypes } from 'sequelize';
import { sequelize } from './db.js';

export const User = sequelize.define('User', {
  name: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.ENUM('STUDENT', 'ADMIN'), allowNull: false, defaultValue: 'STUDENT' }
});

export const Course = sequelize.define('Course', {
  title: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  teacher: { type: DataTypes.STRING, allowNull: false },
  capacity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
  // nr. de inscrieri ACTIVE
  enrolledCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  enrollStart: { type: DataTypes.DATE, allowNull: false },
  enrollEnd: { type: DataTypes.DATE, allowNull: false }
}, {
  indexes: [{ fields: ['title'] }, { fields: ['enrollEnd'] }]
});

export const Enrollment = sequelize.define('Enrollment', {
  status: { type: DataTypes.ENUM('ACTIVE', 'WAITLISTED', 'CANCELLED'), allowNull: false }
}, {
  indexes: [
    // o singura inscriere deschisa per student si curs
    { unique: true, fields: ['studentId', 'courseId'], where: { status: ['ACTIVE', 'WAITLISTED'] }, name: 'one_open_enrollment' },
    { fields: ['courseId', 'status', 'createdAt'] }
  ]
});

// relatii
User.hasMany(Enrollment, { foreignKey: { name: 'studentId', allowNull: false }, onDelete: 'CASCADE' });
Enrollment.belongsTo(User, { as: 'student', foreignKey: 'studentId' });
Course.hasMany(Enrollment, { foreignKey: { name: 'courseId', allowNull: false }, onDelete: 'CASCADE' });
Enrollment.belongsTo(Course, { foreignKey: 'courseId' });
