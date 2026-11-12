import { DEFAULT_DB_FILE, openDb } from './db.js';
import { createApp } from './app.js';

const DB_FILE = process.env.DB_FILE ?? DEFAULT_DB_FILE;
const PORT = Number(process.env.PORT ?? 4000);
const SHUTDOWN_TIMEOUT_MS = 8_000; // docker stop 기본 유예(10초)보다 짧게

const db = openDb(DB_FILE);
const app = createApp(db);

const server = app.listen(PORT, () => {
  console.log(`[careerfit] API http://localhost:${PORT}  (DB: ${DB_FILE})`);
});

// 정상 종료 (docker stop = SIGTERM, Ctrl+C = SIGINT):
// 새 연결 수신 중단 → 진행 중 요청 마무리 → DB 닫기. 시간 초과 시 남은 연결을 끊는다.
let shuttingDown = false;
function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[careerfit] ${signal} 수신, 종료 중...`);

  const timer = setTimeout(() => {
    console.error(`[careerfit] ${SHUTDOWN_TIMEOUT_MS}ms 안에 요청이 끝나지 않아 남은 연결을 끊습니다.`);
    server.closeAllConnections();
  }, SHUTDOWN_TIMEOUT_MS);
  timer.unref();

  server.close((err) => {
    clearTimeout(timer);
    let code = err ? 1 : 0;
    if (err) console.error(err);
    try {
      db.close();
    } catch (e) {
      console.error(e);
      code = 1;
    }
    console.log('[careerfit] 종료 완료');
    process.exit(code);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
