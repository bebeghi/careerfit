// 날짜는 모두 'YYYY-MM-DD' 문자열로 다루고, '오늘'은 항상 Asia/Seoul 기준으로 계산한다.
const seoulFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });

export function seoulToday(): string {
  return seoulFmt.format(new Date()); // en-CA → 2026-11-11
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** 2026-11-14 → 2026.11.14 (화면 표시 형식 통일) */
export function fmtDate(s: string | null): string {
  return s ? s.replaceAll('-', '.') : '';
}

export type DDay = { text: string; tone: 'normal' | 'urgent' | 'muted' | 'closed' };

export function dDay(deadline: string | null): DDay {
  if (!deadline) return { text: '상시채용', tone: 'muted' };
  const diff = Math.round((Date.parse(deadline + 'T00:00:00Z') - Date.parse(seoulToday() + 'T00:00:00Z')) / 86_400_000);
  if (diff < 0) return { text: '마감', tone: 'closed' };
  if (diff === 0) return { text: 'D-Day', tone: 'urgent' };
  return { text: `D-${diff}`, tone: diff <= 7 ? 'urgent' : 'normal' };
}
