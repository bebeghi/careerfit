import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { addDays, seoulToday } from '../src/date.js';
import { seedSample } from '../src/seed.js';

const T = seoulToday();
const job = (o: object = {}) => ({
  company: '테스트기업', title: '공고', position: '직무', url: '', posted_at: addDays(T, -5), deadline: addDays(T, 10),
  requirements: '', preferred: '', certifications: '', ...o,
});

function setup() {
  const db = openDb(':memory:');
  const app = createApp(db);
  const post = async (o: object = {}) => (await request(app).post('/api/jobs').send(job(o)).expect(201)).body.id as number;
  const as = (uid: number | string) => ({
    save: (id: number) => request(app).put(`/api/saved/${id}`).set('X-User-Id', String(uid)),
    unsave: (id: number) => request(app).delete(`/api/saved/${id}`).set('X-User-Id', String(uid)),
    saved: (qs = '') => request(app).get(`/api/saved${qs}`).set('X-User-Id', String(uid)),
    jobs: (qs = '') => request(app).get(`/api/jobs${qs}`).set('X-User-Id', String(uid)),
    job: (id: number) => request(app).get(`/api/jobs/${id}`).set('X-User-Id', String(uid)),
  });
  return { db, app, post, as };
}

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'careerfit-test-'));
  return { file: join(dir, 'test.db'), cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('X-User-Id 검증: 없음·형식 오류 400, 없는 사용자 404', async () => {
  const { app, post } = setup();
  const id = await post();
  assert.equal((await request(app).get('/api/saved').expect(400)).body.code, 'USER_REQUIRED');
  assert.equal((await request(app).put(`/api/saved/${id}`).set('X-User-Id', 'abc').expect(400)).body.code, 'USER_INVALID');
  assert.equal((await request(app).put(`/api/saved/${id}`).set('X-User-Id', '999').expect(404)).body.code, 'USER_NOT_FOUND');
  assert.equal((await request(app).get('/api/jobs').set('X-User-Id', '999').expect(404)).body.code, 'USER_NOT_FOUND');
  await request(app).get('/api/jobs').expect(200); // 헤더 없이 공용 목록은 조회 가능
});

test('사용자 A/B 저장 분리 + 저장 인원 수', async () => {
  const { post, as } = setup();
  const j1 = await post({ title: 'J1' });
  const j2 = await post({ title: 'J2' });
  await as(1).save(j1).expect(200);
  await as(2).save(j2).expect(200);
  const r = (await as(2).save(j1).expect(200)).body;
  assert.deepEqual(r, { job_id: j1, saved: true, save_count: 2 });

  assert.deepEqual((await as(1).saved()).body.items.map((j: any) => j.id), [j1]);
  assert.deepEqual((await as(2).saved()).body.items.map((j: any) => j.id).sort(), [j1, j2].sort());
  const list1 = (await as(1).jobs()).body.items;
  assert.equal(list1.find((j: any) => j.id === j1).saved, true);
  assert.equal(list1.find((j: any) => j.id === j2).saved, false);
  assert.equal((await as(1).job(j2)).body.saved, false);
  assert.equal((await as(2).job(j2)).body.saved, true);
  await as(1).save(99999).expect(404);
});

test('반복 저장·취소 요청은 같은 결과, 중복 행 없음', async () => {
  const { db, post, as } = setup();
  const j = await post();
  for (let i = 0; i < 3; i++) assert.equal((await as(1).save(j).expect(200)).body.save_count, 1);
  const rows = db.prepare('SELECT COUNT(*) AS n FROM saved_jobs WHERE job_id = ?').get(j) as any;
  assert.equal(rows.n, 1);
  for (let i = 0; i < 2; i++) assert.deepEqual((await as(1).unsave(j).expect(200)).body, { job_id: j, saved: false, save_count: 0 });
  assert.deepEqual((await as(2).unsave(j).expect(200)).body.saved, false); // 저장한 적 없어도 오류 아님
});

test('저장 취소는 관계만 해제, 지원 상태·메모·Q&A 보존 → 재저장 시 복원, 인기 집계는 활성 저장만', async () => {
  const { db, post, as } = setup();
  const j = await post();
  await as(1).save(j);
  await as(2).save(j);
  db.prepare("UPDATE saved_jobs SET status = 'APPLIED', cover_letter_memo = '자소서 초안' WHERE user_id = 1 AND job_id = ?").run(j);
  db.prepare("INSERT INTO interview_qas (user_id, job_id, question) VALUES (1, ?, '지원동기')").run(j);

  assert.equal((await as(1).unsave(j)).body.save_count, 1);
  const kept = db.prepare('SELECT * FROM saved_jobs WHERE user_id = 1 AND job_id = ?').get(j) as any;
  assert.equal(kept.is_saved, 0);
  assert.equal(kept.status, 'APPLIED');
  assert.equal(kept.cover_letter_memo, '자소서 초안');
  assert.equal((await as(1).saved()).body.items.length, 0);
  assert.equal((await as(1).jobs()).body.items[0].save_count, 1);

  assert.equal((await as(1).save(j)).body.save_count, 2);
  const back = db.prepare('SELECT * FROM saved_jobs WHERE user_id = 1 AND job_id = ?').get(j) as any;
  assert.equal(back.is_saved, 1);
  assert.equal(back.cover_letter_memo, '자소서 초안');
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM interview_qas').get() as any).n, 1);
});

test('검색: 기업명·공고명·직무, 앞뒤 공백 제거, LIKE 특수문자는 글자로 취급', async () => {
  const { post, as } = setup();
  const a = await post({ company: '누리소프트', title: '백엔드 개발자', position: '개발' });
  const b = await post({ company: '그린마켓', title: '마케터', position: '마케팅' });
  const c = await post({ company: '한빛', title: '100% 성장 인턴', position: '기획' });
  const ids = async (q: string) => (await as(1).jobs(`?q=${encodeURIComponent(q)}`)).body.items.map((j: any) => j.id);
  assert.deepEqual(await ids('  누리  '), [a]);   // 기업명 + trim
  assert.deepEqual(await ids('마케'), [b]);       // 공고명·직무
  assert.deepEqual(await ids('개발'), [a]);
  assert.deepEqual(await ids('%'), [c]);           // % 는 와일드카드가 아님
  assert.deepEqual(await ids('_'), []);
  const none = (await as(1).jobs('?q=없는회사')).body;
  assert.equal(none.items.length, 0);
  assert.equal(none.total, 3); // 공고는 있음 → '검색 결과 없음'
  await as(1).jobs(`?q=${'가'.repeat(101)}`).expect(400);
});

test('정렬: 인기 동률은 게시일·id, 마감임박은 마감 전(당일 포함) → 상시 → 마감, 검색과 함께 적용', async () => {
  const { post, as } = setup();
  const today = await post({ title: '오늘마감', posted_at: addDays(T, -9), deadline: T });
  const soon = await post({ title: '3일', posted_at: addDays(T, -3), deadline: addDays(T, 3) });
  const soonOld = await post({ title: '3일-오래됨', posted_at: addDays(T, -7), deadline: addDays(T, 3) });
  const always = await post({ title: '상시', posted_at: addDays(T, -1), deadline: '' });
  const closedRecent = await post({ title: '어제마감', posted_at: addDays(T, -20), deadline: addDays(T, -1) });
  const closedOld = await post({ title: '5일전마감', posted_at: addDays(T, -20), deadline: addDays(T, -5) });

  const ids = async (qs: string) => (await as(1).jobs(qs)).body.items.map((j: any) => j.id);
  assert.deepEqual(await ids('?sort=deadline'), [today, soon, soonOld, always, closedRecent, closedOld]);

  // 오늘 마감 공고는 마감 배지 대상 아님(서버 기준 당일 유효), 마감 공고도 저장 가능
  await as(1).save(closedOld).expect(200);

  // 인기: soon 2명, soonOld 2명(동률 → 게시일 최신 soon 먼저), today 1명, closedOld 1명(동률 → 게시일)
  await as(1).save(soon); await as(2).save(soon);
  await as(2).save(soonOld); await as(3).save(soonOld);
  await as(3).save(today);
  const pop = await ids('?sort=popular');
  assert.deepEqual(pop.slice(0, 4), [soon, soonOld, today, closedOld]);
  // 나머지(0명)는 게시일 DESC → always(-1), closedRecent(-20)
  assert.deepEqual(pop.slice(4), [always, closedRecent]);

  // 검색 + 정렬
  assert.deepEqual(await ids(`?sort=deadline&q=${encodeURIComponent('마감')}`), [today, closedRecent, closedOld]);
  assert.deepEqual(await ids('?sort=latest&q=3%EC%9D%BC'), [soon, soonOld]);

  // 장바구니: 해당 사용자의 활성 저장 공고 안에서만 검색·정렬
  const mine = async (qs: string) => (await as(1).saved(qs)).body;
  assert.deepEqual((await mine('?sort=deadline')).items.map((j: any) => j.id), [soon, closedOld]);
  assert.deepEqual((await mine(`?q=${encodeURIComponent('오늘')}`)).items, []);
  assert.equal((await mine(`?q=${encodeURIComponent('오늘')}`)).total, 2);
  await as(1).saved('?sort=bad').expect(400);
});

test('서버 재시작(DB 재오픈) 후 저장 상태 유지, 데모 사용자 중복 생성 없음', async () => {
  const { file, cleanup } = tempDir();
  try {
    let db = openDb(file);
    let app = createApp(db);
    const id = (await request(app).post('/api/jobs').send(job()).expect(201)).body.id;
    await request(app).put(`/api/saved/${id}`).set('X-User-Id', '2').expect(200);
    db.close();

    db = openDb(file);
    app = createApp(db);
    const r = await request(app).get('/api/saved').set('X-User-Id', '2').expect(200);
    assert.deepEqual(r.body.items.map((j: any) => j.id), [id]);
    assert.equal((await request(app).get('/api/users')).body.length, 3);
    db.close();
  } finally {
    cleanup();
  }
});

test('기존 DB 마이그레이션: 저장 행·메모 보존, 모두 저장 중으로 간주, 기존 사용자 유지', async () => {
  const { file, cleanup } = tempDir();
  try {
    // 1단계 스키마(is_saved·sample_key 없음, 데모 사용자 5명)로 만든 DB
    const old = new DatabaseSync(file);
    old.exec(`
      CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, company TEXT NOT NULL, title TEXT NOT NULL, position TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '', posted_at TEXT NOT NULL, deadline TEXT, requirements TEXT NOT NULL DEFAULT '', preferred TEXT NOT NULL DEFAULT '',
        certifications TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE saved_jobs (user_id INTEGER NOT NULL, job_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'PLANNED',
        cover_letter_memo TEXT NOT NULL DEFAULT '', portfolio_memo TEXT NOT NULL DEFAULT '', saved_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, job_id));
      CREATE TABLE interview_qas (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, job_id INTEGER NOT NULL, question TEXT NOT NULL,
        answer TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
      INSERT INTO users (name) VALUES ('데모사용자1'),('데모사용자2'),('데모사용자3'),('데모사용자4'),('데모사용자5');
      INSERT INTO jobs (company, title, position, posted_at) VALUES ('기존', '기존 공고', '직무', '2026-11-01');
      INSERT INTO saved_jobs (user_id, job_id, cover_letter_memo) VALUES (4, 1, '기존 메모');
    `);
    old.close();

    const db = openDb(file);
    const app = createApp(db);
    assert.equal((await request(app).get('/api/users')).body.length, 5);
    const r = await request(app).get('/api/saved').set('X-User-Id', '4').expect(200);
    assert.equal(r.body.items[0].save_count, 1);
    assert.equal((db.prepare('SELECT cover_letter_memo FROM saved_jobs').get() as any).cover_letter_memo, '기존 메모');
    db.close();
  } finally {
    cleanup();
  }
});

test('seed: 12개 가상 공고, 재실행해도 중복·덮어쓰기 없음, 사용자 데이터 보존', async () => {
  const db = openDb(':memory:');
  const app = createApp(db);
  const mine = (await request(app).post('/api/jobs').send(job({ title: '내가 등록한 공고' })).expect(201)).body.id;

  const first = seedSample(db);
  assert.equal(first.jobsAdded, 12);
  const sample = db.prepare('SELECT * FROM jobs WHERE sample_key IS NOT NULL').all() as any[];
  assert.equal(sample.length, 12);
  assert.ok(sample.every((j) => j.company.includes('(가상)') && j.url === ''));
  assert.ok(sample.every((j) => !j.deadline || j.deadline >= j.posted_at));
  const dl = sample.map((j) => j.deadline);
  assert.ok(dl.includes(T) && dl.includes(null) && dl.some((d) => d && d < T) && dl.some((d) => d && d > T));

  // 사용자가 샘플을 수정·저장 취소·메모 작성
  const s1 = sample.find((j) => j.sample_key === 'S01');
  await request(app).put(`/api/jobs/${s1.id}`).send(job({ title: '내가 고친 제목' })).expect(200);
  await request(app).delete(`/api/saved/${s1.id}`).set('X-User-Id', '1').expect(200);
  db.prepare("UPDATE saved_jobs SET portfolio_memo = '내 메모' WHERE user_id = 2 AND job_id = ?").run(s1.id);

  const second = seedSample(db);
  assert.deepEqual([second.jobsAdded, second.savesAdded], [0, 0]);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM jobs').get() as any).n, 13);
  const after = db.prepare('SELECT title FROM jobs WHERE id = ?').get(s1.id) as any;
  assert.equal(after.title, '내가 고친 제목');
  const u1 = db.prepare('SELECT is_saved FROM saved_jobs WHERE user_id = 1 AND job_id = ?').get(s1.id) as any;
  assert.equal(u1.is_saved, 0);
  const u2 = db.prepare('SELECT portfolio_memo FROM saved_jobs WHERE user_id = 2 AND job_id = ?').get(s1.id) as any;
  assert.equal(u2.portfolio_memo, '내 메모');
  assert.ok(db.prepare('SELECT 1 FROM jobs WHERE id = ?').get(mine));

  // 목록에서 샘플 식별 가능
  const items = (await request(app).get('/api/jobs')).body.items;
  assert.equal(items.filter((j: any) => j.is_sample).length, 12);
  assert.equal(items.find((j: any) => j.id === mine).is_sample, false);
});
