import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { addDays, seoulToday } from '../date.js';
import { STATUSES } from '../listing.js';
import { readUser } from '../user.js';

export const DEADLINE_SOON_DAYS = 7;
const DEADLINE_SOON_LIMIT = 5;

/**
 * 현재 데모 사용자의 대시보드 집계 (장바구니에 '저장 중'인 공고만, 저장 취소한 공고 제외)
 * - applied_count: 현재 상태가 PLANNED(지원 예정)가 아닌 공고 수 (현재 상태 기준, 과거 이력 아님)
 * - deadline_soon: 마감일이 오늘 ~ 오늘+7일(양 끝 포함, Asia/Seoul). 상시채용·이미 마감은 제외
 */
export function dashboardRouter(db: DatabaseSync): Router {
  const r = Router();
  r.use(readUser(db, true));

  r.get('/', (_req, res) => {
    const uid = res.locals.userId as number;
    const today = seoulToday();
    const until = addDays(today, DEADLINE_SOON_DAYS);

    const status_counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<string, number>;
    const rows = db
      .prepare('SELECT status, COUNT(*) AS n FROM saved_jobs WHERE user_id = ? AND is_saved = 1 GROUP BY status')
      .all(uid) as { status: string; n: number }[];
    for (const row of rows) status_counts[row.status] = row.n;
    // 저장 공고 수 = 상태별 합계 (같은 행 집합을 세므로 항상 일치)
    const saved_count = Object.values(status_counts).reduce((a, b) => a + b, 0);
    const applied_count = saved_count - status_counts.PLANNED;

    const soonWhere = `FROM saved_jobs s JOIN jobs j ON j.id = s.job_id
      WHERE s.user_id = :uid AND s.is_saved = 1 AND j.deadline IS NOT NULL AND j.deadline BETWEEN :today AND :until`;
    const { n: deadline_soon_count } = db.prepare(`SELECT COUNT(*) AS n ${soonWhere}`).get({ uid, today, until }) as { n: number };
    const deadline_soon = db
      .prepare(`SELECT j.id, j.company, j.title, j.position, j.deadline, s.status ${soonWhere} ORDER BY j.deadline ASC, j.id DESC LIMIT ${DEADLINE_SOON_LIMIT}`)
      .all({ uid, today, until });

    res.json({
      today,
      deadline_soon_until: until,
      saved_count,
      applied_count,
      deadline_soon_count,
      status_counts,
      deadline_soon,
    });
  });

  return r;
}
