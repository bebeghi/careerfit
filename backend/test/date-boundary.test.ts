import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { seoulToday } from '../src/date.js';

/*
 * 고정 기준 시각으로 날짜 경계 검증 (실행일과 무관)
 * 기준: 2026-03-01 00:30 KST = 2026-02-28 15:30 UTC → UTC로는 아직 2월 28일
 */
const KST_0301_0030 = Date.parse('2026-02-28T15:30:00Z');

function setup() {
  const db = openDb(':memory:');
  const app = createApp(db);
  const post = async (title: string, deadline: string | null, posted = '2026-02-20') =>
    (await request(app).post('/api/jobs').send({
      company: '기업', title, position: '직무', url: '', posted_at: posted, deadline: deadline ?? '',
      requirements: '', preferred: '', certifications: '',
    }).expect(201)).body.id as number;
  return { app, post };
}

test('고정 날짜: 한국 날짜 판정, 마감 당일 유효, 마감임박순 그룹·동률', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: KST_0301_0030 });
  assert.equal(seoulToday(), '2026-03-01');

  const { app, post } = setup();
  const yesterday = await post('어제 마감', '2026-02-28');
  const older = await post('지난주 마감', '2026-02-22');
  const today = await post('오늘 마감', '2026-03-01');
  const d7 = await post('7일 뒤', '2026-03-08');
  const d8 = await post('8일 뒤', '2026-03-09');
  const tieOld = await post('동률-오래된 게시', '2026-03-05', '2026-02-10');
  const tieNew = await post('동률-최근 게시', '2026-03-05', '2026-02-25');
  const tieSameA = await post('동률-같은 게시 A', '2026-03-05', '2026-02-25');
  const always = await post('상시', null);

  const ids = (await request(app).get('/api/jobs?sort=deadline').expect(200)).body.items.map((j: any) => j.id);
  // 마감 전(마감일 ASC, 동률은 게시일 DESC → id DESC) → 상시 → 마감(마감일 DESC)
  assert.deepEqual(ids, [today, tieSameA, tieNew, tieOld, d7, d8, always, yesterday, older]);
});

test('고정 날짜: 대시보드 마감 임박 = 오늘~7일 뒤 포함, 어제·8일 뒤·상시 제외', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: KST_0301_0030 });
  const { app, post } = setup();
  const ids = {
    yesterday: await post('어제', '2026-02-28'),
    today: await post('오늘', '2026-03-01'),
    d7: await post('7일 뒤', '2026-03-08'),
    d8: await post('8일 뒤', '2026-03-09'),
    always: await post('상시', null),
  };
  for (const id of Object.values(ids)) await request(app).put(`/api/saved/${id}`).set('X-User-Id', '1').expect(200);
  const d = (await request(app).get('/api/dashboard').set('X-User-Id', '1').expect(200)).body;
  assert.equal(d.today, '2026-03-01');
  assert.equal(d.deadline_soon_until, '2026-03-08');
  assert.equal(d.deadline_soon_count, 2);
  assert.deepEqual(d.deadline_soon.map((j: any) => j.id), [ids.today, ids.d7]);
});

test('고정 날짜: 한국 자정을 넘기면 어제 마감 공고는 마감 그룹으로 이동', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-01T14:59:59Z') }); // 3/1 23:59:59 KST
  const { app, post } = setup();
  const due = await post('3/1 마감', '2026-03-01');
  const always = await post('상시', null);
  const order = async () => (await request(app).get('/api/jobs?sort=deadline')).body.items.map((j: any) => j.id);
  assert.equal(seoulToday(), '2026-03-01');
  assert.deepEqual(await order(), [due, always]);   // 당일까지 유효

  t.mock.timers.setTime(Date.parse('2026-03-01T15:00:00Z')); // 3/2 00:00 KST
  assert.equal(seoulToday(), '2026-03-02');
  assert.deepEqual(await order(), [always, due]);   // 마감 그룹(상시 뒤)
});
