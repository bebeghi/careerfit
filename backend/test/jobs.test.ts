import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

function setup() {
  const db = openDb(':memory:');
  return { db, app: createApp(db) };
}

const base = {
  company: '테스트기업',
  title: '2026 하반기 신입 채용',
  position: '백엔드',
  url: 'https://example.com/job/1',
  posted_at: '2026-11-01',
  deadline: '2026-11-30',
  requirements: 'Node.js 경험\nSQL 이해',
  preferred: 'AWS 경험',
  certifications: '정보처리기사',
};

test('공고 등록 → DB 저장 → 목록 조회', async () => {
  const { db, app } = setup();
  const created = await request(app).post('/api/jobs').send(base).expect(201);
  assert.equal(created.body.company, '테스트기업');
  assert.equal(created.body.requirements, 'Node.js 경험\nSQL 이해');
  assert.equal(created.body.save_count, 0);

  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(created.body.id) as any;
  assert.equal(row.title, base.title);

  const list = await request(app).get('/api/jobs').expect(200);
  assert.equal(list.body.items.length, 1);
  assert.equal(list.body.items[0].id, created.body.id);
});

test('마감일 비우면 상시채용(null)으로 저장', async () => {
  const { app } = setup();
  const res = await request(app).post('/api/jobs').send({ ...base, deadline: '' }).expect(201);
  assert.equal(res.body.deadline, null);
});

test('필수값·형식 오류는 400과 필드별 메시지', async () => {
  const { app } = setup();
  const res = await request(app)
    .post('/api/jobs')
    .send({ ...base, company: ' ', posted_at: '2026-13-01', url: 'javascript:alert(1)' })
    .expect(400);
  assert.ok(res.body.errors.company);
  assert.ok(res.body.errors.posted_at);
  assert.ok(res.body.errors.url);

  const res2 = await request(app).post('/api/jobs').send({ ...base, deadline: '2026-10-01' }).expect(400);
  assert.ok(res2.body.errors.deadline);
});

test('정렬: 최신순 / 마감임박순(상시는 뒤) / 인기순(사용자별 저장 수)', async () => {
  const { db, app } = setup();
  const post = async (o: object) => (await request(app).post('/api/jobs').send({ ...base, ...o }).expect(201)).body.id;
  const a = await post({ title: 'A', posted_at: '2026-11-01', deadline: '2026-12-20' });
  const b = await post({ title: 'B', posted_at: '2026-11-05', deadline: '' });
  const c = await post({ title: 'C', posted_at: '2026-11-03', deadline: '2026-11-15' });

  const ids = async (sort: string) => (await request(app).get(`/api/jobs?sort=${sort}`)).body.items.map((j: any) => j.id);
  assert.deepEqual(await ids('latest'), [b, c, a]);
  assert.deepEqual(await ids('deadline'), [c, a, b]);

  // 사용자 3명이 A, 1명이 C 저장 → 인기순 A, C, B
  const save = db.prepare('INSERT INTO saved_jobs (user_id, job_id) VALUES (?, ?)');
  save.run(1, a); save.run(2, a); save.run(3, a); save.run(1, c);
  const pop = (await request(app).get('/api/jobs?sort=popular')).body.items;
  assert.deepEqual(pop.map((j: any) => j.id), [a, c, b]);
  assert.deepEqual(pop.map((j: any) => j.save_count), [3, 1, 0]);

  // 같은 사용자가 같은 공고를 두 번 저장할 수 없음 (PK)
  assert.throws(() => save.run(1, a));
});

test('알 수 없는 정렬값은 최신순으로 처리', async () => {
  const { app } = setup();
  const res = await request(app).get('/api/jobs?sort=DROP%20TABLE').expect(200);
  assert.equal(res.body.sort, 'latest');
});

test('데모 사용자 5명 생성', async () => {
  const { app } = setup();
  const res = await request(app).get('/api/users').expect(200);
  assert.equal(res.body.length, 5);
});
