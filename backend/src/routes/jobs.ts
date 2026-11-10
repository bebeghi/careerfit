import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';

export type JobInput = {
  company: string;
  title: string;
  position: string;
  url: string;
  posted_at: string;
  deadline: string | null;
  requirements: string;
  preferred: string;
  certifications: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** 요청 본문을 검사해 정규화된 값 또는 오류 목록을 돌려준다. */
export function validateJob(body: unknown): { value?: JobInput; errors?: Record<string, string> } {
  const b = (body ?? {}) as Record<string, unknown>;
  const v: JobInput = {
    company: str(b.company),
    title: str(b.title),
    position: str(b.position),
    url: str(b.url),
    posted_at: str(b.posted_at),
    deadline: str(b.deadline) || null,
    requirements: str(b.requirements),
    preferred: str(b.preferred),
    certifications: str(b.certifications),
  };
  const errors: Record<string, string> = {};

  if (!v.company) errors.company = '기업명을 입력하세요.';
  else if (v.company.length > 100) errors.company = '기업명은 100자 이하입니다.';
  if (!v.title) errors.title = '공고명을 입력하세요.';
  else if (v.title.length > 200) errors.title = '공고명은 200자 이하입니다.';
  if (!v.position) errors.position = '직무를 입력하세요.';
  else if (v.position.length > 100) errors.position = '직무는 100자 이하입니다.';
  if (v.url && !/^https?:\/\/\S+$/i.test(v.url)) errors.url = 'http:// 또는 https:// 로 시작하는 주소를 입력하세요.';
  if (!v.posted_at) errors.posted_at = '게시일을 입력하세요.';
  else if (!isValidDate(v.posted_at)) errors.posted_at = '게시일 형식이 올바르지 않습니다. (YYYY-MM-DD)';
  if (v.deadline) {
    if (!isValidDate(v.deadline)) errors.deadline = '마감일 형식이 올바르지 않습니다. (YYYY-MM-DD)';
    else if (v.posted_at && isValidDate(v.posted_at) && v.deadline < v.posted_at)
      errors.deadline = '마감일은 게시일 이후여야 합니다.';
  }
  for (const k of ['requirements', 'preferred', 'certifications'] as const) {
    if (v[k].length > 5000) errors[k] = '5000자 이하로 입력하세요.';
  }

  return Object.keys(errors).length ? { errors } : { value: v };
}

// 정렬 키 → ORDER BY. 사용자 입력을 SQL에 직접 넣지 않도록 화이트리스트로만 매핑
const ORDER_BY: Record<string, string> = {
  latest: 'j.posted_at DESC, j.id DESC',
  popular: 'save_count DESC, j.posted_at DESC, j.id DESC',
  deadline: 'j.deadline IS NULL, j.deadline ASC, j.id DESC', // 상시채용(NULL)은 뒤로
};

const SELECT_JOBS = `
  SELECT j.*, COUNT(s.user_id) AS save_count
  FROM jobs j
  LEFT JOIN saved_jobs s ON s.job_id = j.id
  GROUP BY j.id
`;

const SELECT_ONE = `
  SELECT j.*, (SELECT COUNT(*) FROM saved_jobs s WHERE s.job_id = j.id) AS save_count
  FROM jobs j WHERE j.id = ?
`;

/** 양의 정수 id만 허용. 그 외는 null → 404 */
function parseId(raw: string): number | null {
  return /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : null;
}

export function jobsRouter(db: DatabaseSync): Router {
  const r = Router();

  // 목록 조회: GET /api/jobs?sort=latest|popular|deadline
  r.get('/', (req, res) => {
    const sort = typeof req.query.sort === 'string' && req.query.sort in ORDER_BY ? req.query.sort : 'latest';
    const rows = db.prepare(`${SELECT_JOBS} ORDER BY ${ORDER_BY[sort]}`).all();
    res.json({ sort, items: rows });
  });

  const findJob = (id: number) => db.prepare(`${SELECT_ONE}`).get(id);
  const related = (id: number) => {
    const saved = (db.prepare('SELECT COUNT(*) AS n FROM saved_jobs WHERE job_id = ?').get(id) as { n: number }).n;
    const qas = (db.prepare('SELECT COUNT(*) AS n FROM interview_qas WHERE job_id = ?').get(id) as { n: number }).n;
    return { saved, qas };
  };
  const NOT_FOUND = { message: '공고를 찾을 수 없습니다.' };

  // 등록: POST /api/jobs
  r.post('/', (req, res) => {
    const { value, errors } = validateJob(req.body);
    if (!value) return res.status(400).json({ message: '입력값을 확인하세요.', errors });

    const result = db
      .prepare(
        `INSERT INTO jobs (company, title, position, url, posted_at, deadline, requirements, preferred, certifications)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        value.company, value.title, value.position, value.url, value.posted_at,
        value.deadline, value.requirements, value.preferred, value.certifications,
      );

    res.status(201).json(findJob(Number(result.lastInsertRowid)));
  });

  // 단건 조회: GET /api/jobs/:id  (삭제 안내용 연관 기록 수 포함)
  r.get('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const job = id && findJob(id);
    if (!job) return res.status(404).json(NOT_FOUND);
    res.json({ ...job, related: related(id) });
  });

  // 수정: PUT /api/jobs/:id
  r.put('/:id', (req, res) => {
    const id = parseId(req.params.id);
    if (!id || !findJob(id)) return res.status(404).json(NOT_FOUND);
    const { value, errors } = validateJob(req.body);
    if (!value) return res.status(400).json({ message: '입력값을 확인하세요.', errors });

    db.prepare(
      `UPDATE jobs SET company = ?, title = ?, position = ?, url = ?, posted_at = ?, deadline = ?,
         requirements = ?, preferred = ?, certifications = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      value.company, value.title, value.position, value.url, value.posted_at,
      value.deadline, value.requirements, value.preferred, value.certifications, id,
    );
    res.json(findJob(id));
  });

  // 삭제: DELETE /api/jobs/:id — 장바구니·메모·면접 Q&A 기록까지 한 트랜잭션으로 삭제
  r.delete('/:id', (req, res) => {
    const id = parseId(req.params.id);
    if (!id || !findJob(id)) return res.status(404).json(NOT_FOUND);
    const deleted = related(id);
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM interview_qas WHERE job_id = ?').run(id);
      db.prepare('DELETE FROM saved_jobs WHERE job_id = ?').run(id);
      db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ id, deleted });
  });

  return r;
}
