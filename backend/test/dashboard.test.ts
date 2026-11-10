import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { addDays, seoulToday } from '../src/date.js';
import { seedSample } from '../src/seed.js';

const T = seoulToday();
const job = (o: object = {}) => ({
  company: '기업', title: '공고', position: '직무', url: '', posted_at: addDays(T, -30), deadline: addDays(T, 30),
  requirements: '', preferred: '', certifications: '', ...o,
});

function setup() {
  const db = openDb(':memory:');
  const app = createApp(db);
  const post = async (o: object = {}) => (await request(app).post('/api/jobs').send(job(o)).expect(201)).body.id as number;
  const as = (uid: number) => ({
    save: (id: number) => request(app).put(`/api/saved/${id}`).set('X-User-Id', String(uid)).expect(200),
    unsave: (id: number) => request(app).delete(`/api/saved/${id}`).set('X-User-Id', String(uid)).expect(200),
    status: (id: number, status: string) => request(app).put(`/api/prep/${id}/status`).set('X-User-Id', String(uid)).send({ status }).expect(200),
    dash: async () => (await request(app).get('/api/dashboard').set('X-User-Id', String(uid)).expect(200)).body,
  });
  return { db, app, post, as };
}

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

test('대시보드: 사용자 검증', async () => {
  const { app } = setup();
  assert.equal((await request(app).get('/api/dashboard').expect(400)).body.code, 'USER_REQUIRED');
  assert.equal((await request(app).get('/api/dashboard').set('X-User-Id', '999').expect(404)).body.code, 'USER_NOT_FOUND');
});

test('대시보드: 빈 사용자는 모든 값 0 + 상태 6종 모두 표시', async () => {
  const { as } = setup();
  const d = await as(1).dash();
  assert.equal(d.today, T);
  assert.deepEqual([d.saved_count, d.applied_count, d.deadline_soon_count, d.deadline_soon.length], [0, 0, 0, 0]);
  assert.deepEqual(Object.keys(d.status_counts), ['PLANNED', 'APPLIED', 'DOC_PASSED', 'INTERVIEW', 'OFFER', 'REJECTED']);
  assert.equal(sum(d.status_counts), 0);
});

test('대시보드: 사용자별 집계, 저장 취소 제외, 지원한 공고 = 지원 예정 제외, 상태 합계 = 저장 수', async () => {
  const { post, as } = setup();
  const ids = [];
  for (let i = 0; i < 6; i++) ids.push(await post({ title: `J${i}` }));
  for (const id of ids) await as(1).save(id);
  await as(1).status(ids[0], 'APPLIED');
  await as(1).status(ids[1], 'DOC_PASSED');
  await as(1).status(ids[2], 'INTERVIEW');
  await as(1).status(ids[3], 'REJECTED');
  await as(1).status(ids[4], 'OFFER');
  // 저장 취소한 공고(상태는 보존되어 있어도)는 제외
  await as(1).unsave(ids[4]);
  await as(2).save(ids[0]);

  const d = await as(1).dash();
  assert.equal(d.saved_count, 5);
  assert.deepEqual(d.status_counts, { PLANNED: 1, APPLIED: 1, DOC_PASSED: 1, INTERVIEW: 1, OFFER: 0, REJECTED: 1 });
  assert.equal(sum(d.status_counts), d.saved_count);
  assert.equal(d.applied_count, 4);

  const d2 = await as(2).dash();
  assert.deepEqual([d2.saved_count, d2.applied_count, d2.status_counts.PLANNED], [1, 0, 1]);

  // 재저장하면 보존된 상태로 다시 집계
  await as(1).save(ids[4]);
  const d3 = await as(1).dash();
  assert.deepEqual([d3.saved_count, d3.applied_count, d3.status_counts.OFFER], [6, 5, 1]);
});

test('마감 임박: 오늘~7일 뒤 포함, 어제·8일 뒤·상시 제외, 마감일 ASC·동률 id DESC, 최대 5개', async () => {
  const { post, as } = setup();
  const mk = async (title: string, d: number | null) => {
    const id = await post({ title, deadline: d === null ? '' : addDays(T, d) });
    await as(1).save(id);
    return id;
  };
  const yesterday = await mk('어제', -1);
  const today = await mk('오늘', 0);
  const d7 = await mk('7일 뒤', 7);
  const d8 = await mk('8일 뒤', 8);
  const always = await mk('상시', null);
  const d3a = await mk('3일 뒤 A', 3);
  const d3b = await mk('3일 뒤 B', 3);
  const d1 = await mk('1일 뒤', 1);
  const d5 = await mk('5일 뒤', 5);
  // 다른 사용자가 저장한 임박 공고는 제외, 저장 취소한 공고도 제외
  const other = await post({ title: '남의 공고', deadline: addDays(T, 2) });
  await as(2).save(other);
  const cancelled = await mk('취소', 2);
  await as(1).unsave(cancelled);

  const d = await as(1).dash();
  assert.equal(d.deadline_soon_until, addDays(T, 7));
  assert.equal(d.deadline_soon_count, 6); // 오늘, 1, 3A, 3B, 5, 7
  assert.deepEqual(d.deadline_soon.map((j: any) => j.id), [today, d1, d3b, d3a, d5]);
  const listed = d.deadline_soon.map((j: any) => j.id);
  for (const id of [yesterday, d8, always, other, cancelled, d7]) assert.ok(!listed.includes(id));
  assert.deepEqual(Object.keys(d.deadline_soon[0]).sort(), ['company', 'deadline', 'id', 'position', 'status', 'title']);
});

test('장바구니 상태 필터와 대시보드 상태 건수가 일치 (검색·정렬과 함께 사용 가능)', async () => {
  const { app, as } = setup();
  const ids: number[] = [];
  for (const t of ['개발 A', '개발 B', '디자인 C']) ids.push((await request(app).post('/api/jobs').send(job({ title: t })).expect(201)).body.id);
  for (const id of ids) await as(1).save(id);
  await as(1).status(ids[0], 'APPLIED');
  await as(1).status(ids[2], 'APPLIED');
  const d = await as(1).dash();
  const list = (await request(app).get('/api/saved?status=APPLIED&sort=deadline').set('X-User-Id', '1').expect(200)).body;
  assert.equal(list.items.length, d.status_counts.APPLIED);
  const searched = (await request(app).get(`/api/saved?status=APPLIED&q=${encodeURIComponent('디자인')}`).set('X-User-Id', '1')).body;
  assert.deepEqual(searched.items.map((j: any) => j.id), [ids[2]]);
});

test('seed: 데모 사용자별로 다양한 지원 상태, 기존 기록은 덮어쓰지 않음', async () => {
  const { db, app } = setup();
  seedSample(db);
  const dash = async (u: number) => (await request(app).get('/api/dashboard').set('X-User-Id', String(u))).body;
  for (const u of [1, 2, 3]) {
    const d = await dash(u);
    assert.ok(d.saved_count >= 4, `user${u} saved`);
    assert.ok(d.applied_count >= 1 && d.applied_count < d.saved_count, `user${u} mix`);
    assert.equal(sum(d.status_counts), d.saved_count);
  }
  const used = new Set<string>();
  for (const u of [1, 2, 3]) for (const [k, v] of Object.entries((await dash(u)).status_counts)) if ((v as number) > 0) used.add(k);
  assert.equal(used.size, 6); // 6개 상태가 모두 시연됨

  // 사용자가 바꾼 상태는 재실행해도 유지
  const s01 = (db.prepare("SELECT id FROM jobs WHERE sample_key = 'S01'").get() as any).id;
  db.prepare("UPDATE saved_jobs SET status = 'REJECTED' WHERE user_id = 1 AND job_id = ?").run(s01);
  seedSample(db);
  assert.equal((db.prepare('SELECT status FROM saved_jobs WHERE user_id = 1 AND job_id = ?').get(s01) as any).status, 'REJECTED');
});
