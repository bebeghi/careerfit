import { DEFAULT_DB_FILE, openDb } from './db.js';
import { createApp } from './app.js';

const DB_FILE = process.env.DB_FILE ?? DEFAULT_DB_FILE;
const PORT = Number(process.env.PORT ?? 4000);

const db = openDb(DB_FILE);
const app = createApp(db);

app.listen(PORT, () => {
  console.log(`[careerfit] API http://localhost:${PORT}  (DB: ${DB_FILE})`);
});
