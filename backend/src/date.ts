// 서버의 '오늘'은 항상 Asia/Seoul 기준 YYYY-MM-DD
const seoulFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });

export function seoulToday(now = new Date()): string {
  return seoulFmt.format(now);
}

/** YYYY-MM-DD 에 n일 더하기 (음수 가능) */
export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
