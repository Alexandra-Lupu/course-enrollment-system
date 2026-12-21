// Pornirea serverului
import { initDb } from './db.js';
import { createApp } from './app.js';
import './models.js';

const PORT = process.env.PORT || 3000;

await initDb();
createApp().listen(PORT, () => console.log(`Server pornit pe http://localhost:${PORT}`));
