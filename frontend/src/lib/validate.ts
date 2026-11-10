import type { JobForm } from '../api';
import { isValidDate } from './date';

/** 서버(backend/src/routes/jobs.ts validateJob)와 같은 규칙. 서버 검증이 최종 기준이다. */
export function validateJobForm(raw: JobForm): Record<string, string> {
  const f = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.trim()])) as JobForm;
  const e: Record<string, string> = {};

  if (!f.company) e.company = '기업명을 입력하세요.';
  else if (f.company.length > 100) e.company = '기업명은 100자 이하입니다.';
  if (!f.title) e.title = '공고명을 입력하세요.';
  else if (f.title.length > 200) e.title = '공고명은 200자 이하입니다.';
  if (!f.position) e.position = '직무를 입력하세요.';
  else if (f.position.length > 100) e.position = '직무는 100자 이하입니다.';
  if (f.url && !/^https?:\/\/\S+$/i.test(f.url)) e.url = 'http:// 또는 https:// 로 시작하는 주소를 입력하세요.';
  if (!f.posted_at) e.posted_at = '게시일을 입력하세요.';
  else if (!isValidDate(f.posted_at)) e.posted_at = '게시일 형식이 올바르지 않습니다. (YYYY-MM-DD)';
  if (f.deadline) {
    if (!isValidDate(f.deadline)) e.deadline = '마감일 형식이 올바르지 않습니다. (YYYY-MM-DD)';
    else if (f.posted_at && isValidDate(f.posted_at) && f.deadline < f.posted_at) e.deadline = '마감일은 게시일 이후여야 합니다.';
  }
  for (const k of ['requirements', 'preferred', 'certifications'] as const) {
    if (f[k].length > 5000) e[k] = '5000자 이하로 입력하세요.';
  }
  return e;
}
