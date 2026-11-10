import express, { type ErrorRequestHandler } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { jobsRouter } from './routes/jobs.js';
import { savedRouter } from './routes/saved.js';
import { prepRouter } from './routes/prep.js';
import { dashboardRouter } from './routes/dashboard.js';

export function createApp(db: DatabaseSync) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ ok: true });
  });

  // 데모 사용자 목록 (화면 상단 사용자 전환용)
  app.get('/api/users', (_req, res) => {
    res.json(db.prepare('SELECT id, name FROM users ORDER BY id').all());
  });

  app.use('/api/jobs', jobsRouter(db));
  app.use('/api/saved', savedRouter(db));
  app.use('/api/prep/:jobId', prepRouter(db));
  app.use('/api/dashboard', dashboardRouter(db));

  app.use('/api', (_req, res) => res.status(404).json({ message: '없는 API입니다.' }));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON 형식이 올바르지 않습니다.' });
    console.error(err);
    res.status(500).json({ message: '서버 오류가 발생했습니다.' });
  };
  app.use(onError);

  return app;
}
