import { Router, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { STATUSES } from '../listing.js';
import { readUser } from '../user.js';
import { parseId } from './jobs.js';

/*
 * 지원 준비(지원 상태·준비 메모·면접 Q&A) — 현재 데모 사용자(X-User-Id) + 공고에 연결된 개인 기록.
 * - user_id는 요청 본문이 아니라 서버에서 검증한 헤더 값만 사용
 * - 공고를 '저장 중'일 때만 조회·편집 가능 (저장 취소 중에는 기록 보존, 409 NOT_SAVED)
 * - Q&A는 id + user_id + job_id 로 소유자 제한 → 다른 사용자의 Q&A는 404
 */
export const MEMO_MAX = 10_000;
export const QUESTION_MAX = 500;
export const ANSWER_MAX = 10_000;

const err = (res: Response, status: number, code: string, message: string, errors?: Record<string, string>) =>
  res.status(status).json({ code, message, ...(errors && { errors }) });

type Prep = { status: string; cover_letter_memo: string; portfolio_memo: string };

export function prepRouter(db: DatabaseSync): Router {
  const r = Router({ mergeParams: true });
  r.use(readUser(db, true));

  const getPrep = (uid: number, jobId: number) =>
    db.prepare('SELECT status, cover_letter_memo, portfolio_memo FROM saved_jobs WHERE user_id = ? AND job_id = ? AND is_saved = 1')
      .get(uid, jobId) as Prep | undefined;
  const listQas = (uid: number, jobId: number) =>
    db.prepare('SELECT id, question, answer, created_at, updated_at FROM interview_qas WHERE user_id = ? AND job_id = ? ORDER BY created_at DESC, id DESC')
      .all(uid, jobId);
  const getQa = (id: number, uid: number, jobId: number) =>
    db.prepare('SELECT id, question, answer, created_at, updated_at FROM interview_qas WHERE id = ? AND user_id = ? AND job_id = ?')
      .get(id, uid, jobId);

  // 공통: 공고 존재 + 저장 중 확인
  r.use((req, res, next) => {
    const jobId = parseId(String(req.params.jobId));
    if (!jobId || !db.prepare('SELECT 1 FROM jobs WHERE id = ?').get(jobId))
      return err(res, 404, 'JOB_NOT_FOUND', '공고를 찾을 수 없습니다.');
    const prep = getPrep(res.locals.userId, jobId);
    if (!prep) return err(res, 409, 'NOT_SAVED', '장바구니에 저장한 공고만 지원 준비를 할 수 있습니다.');
    res.locals.jobId = jobId;
    res.locals.prep = prep;
    next();
  });

  // 조회: GET /api/prep/:jobId
  r.get('/', (_req, res) => {
    const { userId, jobId, prep } = res.locals;
    res.json({ job_id: jobId, ...prep, qas: listQas(userId, jobId) });
  });

  // 지원 상태: PUT /api/prep/:jobId/status { status }
  r.put('/status', (req, res) => {
    const status = req.body?.status;
    if (typeof status !== 'string' || !(STATUSES as readonly string[]).includes(status))
      return err(res, 400, 'VALIDATION', '허용되지 않은 지원 상태입니다.', { status: `${STATUSES.join(', ')} 중 하나여야 합니다.` });
    const { userId, jobId } = res.locals;
    db.prepare('UPDATE saved_jobs SET status = ? WHERE user_id = ? AND job_id = ? AND is_saved = 1').run(status, userId, jobId);
    res.json({ job_id: jobId, status });
  });

  // 준비 메모: PUT /api/prep/:jobId/memo { cover_letter_memo, portfolio_memo } — 빈 문자열이면 지움
  r.put('/memo', (req, res) => {
    const errors: Record<string, string> = {};
    const memo = (k: 'cover_letter_memo' | 'portfolio_memo') => {
      const v = req.body?.[k];
      if (typeof v !== 'string') { errors[k] = '문자열이어야 합니다.'; return ''; }
      if (v.length > MEMO_MAX) errors[k] = `${MEMO_MAX.toLocaleString()}자 이하로 입력하세요.`;
      return v.trim() === '' ? '' : v;
    };
    const cover = memo('cover_letter_memo');
    const portfolio = memo('portfolio_memo');
    if (Object.keys(errors).length) return err(res, 400, 'VALIDATION', '입력값을 확인하세요.', errors);
    const { userId, jobId } = res.locals;
    db.prepare('UPDATE saved_jobs SET cover_letter_memo = ?, portfolio_memo = ? WHERE user_id = ? AND job_id = ? AND is_saved = 1')
      .run(cover, portfolio, userId, jobId);
    res.json({ job_id: jobId, cover_letter_memo: cover, portfolio_memo: portfolio });
  });

  const validateQa = (body: unknown) => {
    const b = (body ?? {}) as Record<string, unknown>;
    const errors: Record<string, string> = {};
    const question = typeof b.question === 'string' ? b.question.trim() : '';
    const answer = typeof b.answer === 'string' ? b.answer.trim() : b.answer === undefined ? '' : null;
    if (!question) errors.question = '질문을 입력하세요.';
    else if (question.length > QUESTION_MAX) errors.question = `질문은 ${QUESTION_MAX}자 이하입니다.`;
    if (answer === null) errors.answer = '답변은 문자열이어야 합니다.';
    else if (answer.length > ANSWER_MAX) errors.answer = `답변은 ${ANSWER_MAX.toLocaleString()}자 이하입니다.`;
    return { errors, question, answer: answer ?? '' };
  };

  // Q&A 등록: POST /api/prep/:jobId/qas { question, answer }
  r.post('/qas', (req, res) => {
    const v = validateQa(req.body);
    if (Object.keys(v.errors).length) return err(res, 400, 'VALIDATION', '입력값을 확인하세요.', v.errors);
    const { userId, jobId } = res.locals;
    const id = Number(db.prepare('INSERT INTO interview_qas (user_id, job_id, question, answer) VALUES (?, ?, ?, ?)')
      .run(userId, jobId, v.question, v.answer).lastInsertRowid);
    res.status(201).json(getQa(id, userId, jobId));
  });

  // Q&A 수정: PUT /api/prep/:jobId/qas/:qaId
  r.put('/qas/:qaId', (req, res) => {
    const { userId, jobId } = res.locals;
    const qaId = parseId(req.params.qaId);
    if (!qaId || !getQa(qaId, userId, jobId)) return err(res, 404, 'QA_NOT_FOUND', '면접 질문을 찾을 수 없습니다.');
    const v = validateQa(req.body);
    if (Object.keys(v.errors).length) return err(res, 400, 'VALIDATION', '입력값을 확인하세요.', v.errors);
    db.prepare("UPDATE interview_qas SET question = ?, answer = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND job_id = ?")
      .run(v.question, v.answer, qaId, userId, jobId);
    res.json(getQa(qaId, userId, jobId));
  });

  // Q&A 삭제: DELETE /api/prep/:jobId/qas/:qaId
  r.delete('/qas/:qaId', (req, res) => {
    const { userId, jobId } = res.locals;
    const qaId = parseId(req.params.qaId);
    const changes = qaId
      ? Number(db.prepare('DELETE FROM interview_qas WHERE id = ? AND user_id = ? AND job_id = ?').run(qaId, userId, jobId).changes)
      : 0;
    if (!changes) return err(res, 404, 'QA_NOT_FOUND', '면접 질문을 찾을 수 없습니다.');
    res.json({ id: qaId, deleted: true });
  });

  return r;
}
