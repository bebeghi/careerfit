import type { DatabaseSync } from 'node:sqlite';
import { seoulToday } from './date.js';

export const SORTS = ['latest', 'popular', 'deadline'] as const;
// 지원 상태: 지원 예정 / 지원 완료 / 서류 합격 / 면접 / 최종 합격 / 불합격
export const STATUSES = ['PLANNED', 'APPLIED', 'DOC_PASSED', 'INTERVIEW', 'OFFER', 'REJECTED'] as const;
export type Sort = (typeof SORTS)[number];

// 정렬 키 → ORDER BY (화이트리스트). :today는 매개변수로 바인딩
const ORDER_BY: Record<Sort, string> = {
  latest: 'j.posted_at DESC, j.id DESC',
  popular: 'save_count DESC, j.posted_at DESC, j.id DESC',
  // 마감 전(마감일 ASC) → 상시채용 → 마감(마감일 DESC). 마감일 당일까지 마감 전으로 본다.
  deadline: `CASE WHEN j.deadline IS NULL THEN 1 WHEN j.deadline >= :today THEN 0 ELSE 2 END,
             CASE WHEN j.deadline >= :today THEN j.deadline END ASC,
             CASE WHEN j.deadline < :today THEN j.deadline END DESC,
             j.posted_at DESC, j.id DESC`,
};

// save_count = 현재 저장 중인 서로 다른 사용자 수 (PK가 user_id+job_id라 행 수 = 사용자 수)
export const JOB_COLUMNS = `
  j.*,
  (SELECT COUNT(*) FROM saved_jobs s WHERE s.job_id = j.id AND s.is_saved = 1) AS save_count,
  EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = :uid AND s.is_saved = 1) AS saved,
  (SELECT s.status FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = :uid AND s.is_saved = 1) AS status
`;

export type ListQuery = { sort: Sort; q: string; status?: string };

/** ?sort, ?q 검증. 허용하지 않은 정렬값은 오류 */
export function parseListQuery(query: Record<string, unknown>): { value?: ListQuery; error?: string } {
  const sort = query.sort === undefined || query.sort === '' ? 'latest' : query.sort;
  if (typeof sort !== 'string' || !(SORTS as readonly string[]).includes(sort))
    return { error: `정렬은 ${SORTS.join(', ')} 중 하나여야 합니다.` };
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  if (q.length > 100) return { error: '검색어는 100자 이하입니다.' };
  const status = query.status === undefined || query.status === '' || query.status === 'ALL' ? undefined : query.status;
  if (status !== undefined && (typeof status !== 'string' || !(STATUSES as readonly string[]).includes(status)))
    return { error: `지원 상태는 ALL, ${STATUSES.join(', ')} 중 하나여야 합니다.` };
  return { value: { sort: sort as Sort, q, status } };
}

const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

export function toJob(row: Record<string, unknown>) {
  const { sample_key, saved, ...rest } = row;
  return { ...rest, saved: !!saved, is_sample: sample_key != null };
}

/**
 * 공고 목록 (검색·정렬은 서버에서). savedOnly면 해당 사용자의 '저장 중' 공고만.
 * total = 검색 조건 없이 대상 전체 수 → '공고 없음'과 '검색 결과 없음' 구분용
 */
export function listJobs(db: DatabaseSync, { sort, q, status }: ListQuery, uid: number | null, savedOnly: boolean) {
  const params = { uid: uid ?? 0, today: seoulToday(), q: `%${likeEscape(q)}%`, status: status ?? '' };
  const scope = savedOnly
    ? 'EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = :uid AND s.is_saved = 1)'
    : '1 = 1';
  const search = q
    ? `AND (j.company LIKE :q ESCAPE '\\' OR j.title LIKE :q ESCAPE '\\' OR j.position LIKE :q ESCAPE '\\')`
    : '';
  // 상태 필터는 장바구니(savedOnly)에서만
  const statusFilter = savedOnly && status
    ? 'AND EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = :uid AND s.is_saved = 1 AND s.status = :status)'
    : '';
  const items = db
    .prepare(`SELECT ${JOB_COLUMNS} FROM jobs j WHERE ${scope} ${search} ${statusFilter} ORDER BY ${ORDER_BY[sort]}`)
    .all(pick(params, ['uid', 'today', ...(q ? ['q'] : []), ...(statusFilter ? ['status'] : [])], sort))
    .map(toJob);
  const { n } = db.prepare(`SELECT COUNT(*) AS n FROM jobs j WHERE ${scope}`).get(savedOnly ? { uid: params.uid } : {}) as { n: number };
  if (!savedOnly) return { sort, q, total: n, items };
  // 장바구니: 상태별 개수 (필터 버튼 표시용, 검색과 무관하게 전체 저장 기준)
  const status_counts = Object.fromEntries(STATUSES.map((st) => [st, 0])) as Record<string, number>;
  for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM saved_jobs WHERE user_id = ? AND is_saved = 1 GROUP BY status').all(params.uid) as { status: string; n: number }[])
    status_counts[row.status] = row.n;
  return { sort, q, status: status ?? 'ALL', total: n, status_counts, items };
}

// node:sqlite는 쿼리에 없는 이름을 넘기면 오류 → 실제 사용하는 매개변수만 전달
function pick(p: Record<string, string | number>, keys: string[], sort: Sort) {
  const out: Record<string, string | number> = {};
  for (const k of keys) if (k !== 'today' || sort === 'deadline') out[k] = p[k];
  return out;
}
