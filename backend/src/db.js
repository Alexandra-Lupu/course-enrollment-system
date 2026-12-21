// Conexiunea la baza de date (SQLite prin Sequelize)
import { Sequelize } from 'sequelize';
import sqlite3 from 'sqlite3';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

// Sequelize deschide o conexiune SQLite separată pentru FIECARE tranzacție.
// Implicit, dacă baza e ocupată de altă tranzacție, SQLite dă imediat eroarea SQLITE_BUSY.
// Aici spunem fiecărei conexiuni noi să AȘTEPTE până la 5 secunde, în loc să dea eroare.
// (problemă găsită de testul cu 20 de cereri concurente - vezi docs/ai-usage.md)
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

// Pornește baza de date: setări SQLite + creare tabele + reguli în baza de date
export async function initDb({ reset = false } = {}) {
  // WAL = mai multe citiri în paralel cu o scriere; busy_timeout = așteaptă în loc să dea eroare
  await sequelize.query('PRAGMA journal_mode = WAL;');
  await sequelize.query('PRAGMA busy_timeout = 5000;');
  await sequelize.query('PRAGMA foreign_keys = ON;');

  await sequelize.sync({ force: reset });

  // INVARIANTĂ protejată de baza de date: locurile ocupate nu pot depăși capacitatea.
  // Chiar dacă un bug din cod ar încerca, baza de date refuză modificarea.
  await sequelize.query(`
    CREATE TRIGGER IF NOT EXISTS courses_capacity_check
    BEFORE UPDATE ON Courses
    WHEN NEW.enrolledCount > NEW.capacity OR NEW.enrolledCount < 0
    BEGIN
      SELECT RAISE(ABORT, 'CAPACITY_VIOLATION');
    END;
  `);
}
