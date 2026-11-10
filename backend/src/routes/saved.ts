import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { listJobs, parseListQuery } from '../listing.js';
import { readUser } from '../user.js';
import { parseId } from './jobs.js';

/** 현재 데모 사용자(X-User-Id)의 장바구니 */
export function savedRouter(db: DatabaseSync): Router {
  const r = Router();
  r.use(readUser(db, true));

  const exists = (id: number) => !!db.prepare('SELECT 1 FROM jobs WHERE id = ?').get(id);
  const state = (uid: number, jobId: number) => {
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM saved_jobs WHERE job_id = ? AND is_saved = 1').get(jobId) as { n: number };
    const mine = db.prepare('SELECT is_saved FROM saved_jobs WHERE user_id = ? AND job_id = ?').get(uid, jobId) as { is_saved: number } | undefined;
    return { job_id: jobId, saved: mine?.is_saved === 1, save_count: n };
  };
  const NOT_FOUND = { message: '공고를 찾을 수 없습니다.' };

  // 장바구니 목록: GET /api/saved?sort=&q=
  r.get('/', (req, res) => {
    const { value, error } = parseListQuery(req.query);
    if (!value) return res.status(400).json({ message: error });
    res.json(listJobs(db, value, res.locals.userId, true));
  });

  // 저장: PUT /api/saved/:jobId — 반복 요청해도 같은 결과. 예전 행이 있으면 다시 활성화(개인 기록 유지)
  r.put('/:jobId', (req, res) => {
    const jobId = parseId(req.params.jobId);
    if (!jobId || !exists(jobId)) return res.status(404).json(NOT_FOUND);
    const uid = res.locals.userId as number;
    db.prepare(
      `INSERT INTO saved_jobs (user_id, job_id, is_saved) VALUES (?, ?, 1)
       ON CONFLICT (user_id, job_id) DO UPDATE
         SET is_saved = 1, saved_at = CASE WHEN is_saved = 0 THEN datetime('now') ELSE saved_at END`,
    ).run(uid, jobId);
    res.json(state(uid, jobId));
  });

  // 저장 취소: DELETE /api/saved/:jobId — 장바구니 관계만 해제, 지원 상태·메모는 보존. 반복 요청해도 같은 결과
  r.delete('/:jobId', (req, res) => {
    const jobId = parseId(req.params.jobId);
    if (!jobId || !exists(jobId)) return res.status(404).json(NOT_FOUND);
    const uid = res.locals.userId as number;
    db.prepare('UPDATE saved_jobs SET is_saved = 0 WHERE user_id = ? AND job_id = ?').run(uid, jobId);
    res.json(state(uid, jobId));
  });

  return r;
}
