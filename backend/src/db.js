import { Sequelize } from 'sequelize';
import sqlite3 from 'sqlite3';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

// fiecare tranzactie are conexiunea ei; daca baza e ocupata,
// conexiunea asteapta pana la 5s in loc sa dea SQLITE_BUSY
class WaitingDatabase extends sqlite3.Database {
  constructor(file, mode, callback) {
    super(file, mode, (err) => {
      if (!err) this.configure('busyTimeout', 5000);
      callback(err);
    });
  }
}

export const sequelize = new Sequelize({
  dialect: 'sqlite',
  dialectModule: { ...sqlite3, Database: WaitingDatabase },
  storage: process.env.DB_FILE || './data.sqlite',
  logging: false
});

export async function initDb({ reset = false } = {}) {
  await sequelize.query('PRAGMA journal_mode = WAL;');
  await sequelize.query('PRAGMA busy_timeout = 5000;');
  await sequelize.query('PRAGMA foreign_keys = ON;');

  await sequelize.sync({ force: reset });

  // trigger: enrolledCount nu poate depasi capacity
  await sequelize.query(`
    CREATE TRIGGER IF NOT EXISTS courses_capacity_check
    BEFORE UPDATE ON Courses
    WHEN NEW.enrolledCount > NEW.capacity OR NEW.enrolledCount < 0
    BEGIN
      SELECT RAISE(ABORT, 'CAPACITY_VIOLATION');
    END;
  `);
}
