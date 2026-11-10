import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openDb } from './db.js';
import { createApp } from './app.js';

const here = dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_FILE ?? join(here, '..', 'data', 'careerfit.db');
const PORT = Number(process.env.PORT ?? 4000);

const db = openDb(DB_FILE);
const app = createApp(db);

app.listen(PORT, () => {
  console.log(`[careerfit] API http://localhost:${PORT}  (DB: ${DB_FILE})`);
});
