import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { addDays, seoulToday } from '../src/date.js';

const T = seoulToday();
const job = (o: object = {}) => ({
  company: '테스트기업', title: '공고', position: '직무', url: '', posted_at: addDays(T, -5), deadline: addDays(T, 10),
  requirements: '', preferred: '', certifications: '', ...o,
});

function make(app: ReturnType<typeof createApp>) {
  const post = async (o: object = {}) => (await request(app).post('/api/jobs').send(job(o)).expect(201)).body.id as number;
  const as = (uid: number | string) => {
    const h = (r: request.Test) => r.set('X-User-Id', String(uid));
    return {
      save: (id: number) => h(request(app).put(`/api/saved/${id}`)),
      unsave: (id: number) => h(request(app).delete(`/api/saved/${id}`)),
      saved: (qs = '') => h(request(app).get(`/api/saved${qs}`)),
      prep: (id: number | string) => h(request(app).get(`/api/prep/${id}`)),
      status: (id: number, status: unknown) => h(request(app).put(`/api/prep/${id}/status`)).send({ status }),
      memo: (id: number, cover_letter_memo: unknown, portfolio_memo: unknown) =>
        h(request(app).put(`/api/prep/${id}/memo`)).send({ cover_letter_memo, portfolio_memo }),
      addQa: (id: number, body: object) => h(request(app).post(`/api/prep/${id}/qas`)).send(body),
      editQa: (id: number, qa: number | string, body: object) => h(request(app).put(`/api/prep/${id}/qas/${qa}`)).send(body),
      delQa: (id: number, qa: number | string) => h(request(app).delete(`/api/prep/${id}/qas/${qa}`)),
    };
  };
  return { post, as };
}

function setup() {
  const db = openDb(':memory:');
  const app = createApp(db);
  return { db, app, ...make(app) };
}

test('지원 준비 접근: 사용자·공고·저장 여부 오류가 일관됨', async () => {
  const { app, post, as } = setup();
  const j = await post();
  assert.equal((await request(app).get(`/api/prep/${j}`).expect(400)).body.code, 'USER_REQUIRED');
  assert.equal((await as(999).prep(j).expect(404)).body.code, 'USER_NOT_FOUND');
  assert.equal((await as(1).prep(99999).expect(404)).body.code, 'JOB_NOT_FOUND');
  assert.equal((await as(1).prep('abc').expect(404)).body.code, 'JOB_NOT_FOUND');
  assert.equal((await as(1).prep(j).expect(409)).body.code, 'NOT_SAVED');
  assert.equal((await as(1).memo(j, 'a', 'b').expect(409)).body.code, 'NOT_SAVED');
  assert.equal((await as(1).addQa(j, { question: 'q' }).expect(409)).body.code, 'NOT_SAVED');

  await as(1).save(j);
  const p = (await as(1).prep(j).expect(200)).body;
  assert.deepEqual(p, { job_id: j, status: 'PLANNED', cover_letter_memo: '', portfolio_memo: '', qas: [] }); // 첫 저장 = 지원 예정
});

test('지원 상태 변경·검증, 장바구니 상태 필터 + 검색·정렬 조합', async () => {
  const { post, as } = setup();
  const a = await post({ title: '백엔드 A', posted_at: addDays(T, -1), deadline: addDays(T, 20) });
  const b = await post({ title: '백엔드 B', posted_at: addDays(T, -3), deadline: addDays(T, 2) });
  const c = await post({ title: '마케팅 C', posted_at: addDays(T, -2), deadline: addDays(T, 5) });
  for (const id of [a, b, c]) await as(1).save(id);

  await as(1).status(a, 'NOPE').expect(400);
  await as(1).status(a, null).expect(400);
  assert.equal((await as(1).status(a, 'APPLIED').expect(200)).body.status, 'APPLIED');
  await as(1).status(b, 'APPLIED');
  await as(1).status(c, 'INTERVIEW');

  const ids = async (qs: string) => (await as(1).saved(qs).expect(200)).body.items.map((j: any) => j.id);
  assert.deepEqual(await ids('?status=APPLIED'), [a, b]);                       // 최신순
  assert.deepEqual(await ids('?status=APPLIED&sort=deadline'), [b, a]);         // 마감임박순
  assert.deepEqual(await ids(`?status=APPLIED&q=${encodeURIComponent('B')}`), [b]); // 검색과 함께
  assert.deepEqual(await ids('?status=OFFER'), []);
  assert.deepEqual(await ids('?status=ALL'), [a, c, b]);
  await as(1).saved('?status=BAD').expect(400);

  const r = (await as(1).saved('?status=APPLIED')).body;
  assert.equal(r.status_counts.APPLIED, 2);
  assert.equal(r.status_counts.INTERVIEW, 1);
  assert.equal(r.status_counts.PLANNED, 0);
  assert.equal(r.items[0].status, 'APPLIED');
});

test('준비 메모 저장·비우기·길이 검증, 본문의 user_id는 무시', async () => {
  const { db, post, as } = setup();
  const j = await post();
  await as(1).save(j);
  await as(2).save(j);

  const m = await as(1).memo(j, '1. 지원동기\n2. 경험', '포트폴리오 링크 정리').expect(200);
  assert.equal(m.body.cover_letter_memo, '1. 지원동기\n2. 경험');
  assert.equal((await as(1).prep(j)).body.portfolio_memo, '포트폴리오 링크 정리');

  // 빈 문자열(공백만)로 지우기
  await as(1).memo(j, '   ', '').expect(200);
  const p = (await as(1).prep(j)).body;
  assert.deepEqual([p.cover_letter_memo, p.portfolio_memo], ['', '']);

  const long = await as(1).memo(j, 'a'.repeat(10_001), 'b').expect(400);
  assert.ok(long.body.errors.cover_letter_memo);
  await as(1).memo(j, 'a'.repeat(10_000), 'b').expect(200);
  await as(1).memo(j, 1, 'b').expect(400);

  // 다른 사용자 id를 본문에 넣어도 헤더 사용자에게만 저장
  await request(createAppFrom(db)).put(`/api/prep/${j}/memo`).set('X-User-Id', '1')
    .send({ user_id: 2, cover_letter_memo: '내 것', portfolio_memo: '' }).expect(200);
  assert.equal((await as(2).prep(j)).body.cover_letter_memo, '');
  assert.equal((await as(1).prep(j)).body.cover_letter_memo, '내 것');
});

const createAppFrom = (db: ReturnType<typeof openDb>) => createApp(db);

test('면접 Q&A 등록·수정·삭제, 검증, 최신순, 줄바꿈 보존', async () => {
  const { post, as } = setup();
  const j = await post();
  await as(1).save(j);

  assert.ok((await as(1).addQa(j, { question: '   ', answer: 'x' }).expect(400)).body.errors.question);
  assert.ok((await as(1).addQa(j, { question: 'q'.repeat(501) }).expect(400)).body.errors.question);
  assert.ok((await as(1).addQa(j, { question: 'q', answer: 'a'.repeat(10_001) }).expect(400)).body.errors.answer);
  await as(1).addQa(j, { question: 'q'.repeat(500), answer: 'a'.repeat(10_000) }).expect(201);

  const q1 = (await as(1).addQa(j, { question: '  자기소개  ' }).expect(201)).body;
  assert.equal(q1.question, '자기소개');
  assert.equal(q1.answer, '');
  const q2 = (await as(1).addQa(j, { question: '지원 동기', answer: '첫째\n둘째' }).expect(201)).body;
  const list = (await as(1).prep(j)).body.qas;
  assert.deepEqual(list.slice(0, 2).map((x: any) => x.id), [q2.id, q1.id]); // 최신 등록순
  assert.equal(list[0].answer, '첫째\n둘째');

  const e = (await as(1).editQa(j, q1.id, { question: '1분 자기소개', answer: '안녕하세요' }).expect(200)).body;
  assert.deepEqual([e.question, e.answer], ['1분 자기소개', '안녕하세요']);
  await as(1).editQa(j, q1.id, { question: '' }).expect(400);
  assert.equal((await as(1).editQa(j, 99999, { question: 'x' }).expect(404)).body.code, 'QA_NOT_FOUND');

  await as(1).delQa(j, q1.id).expect(200);
  assert.equal((await as(1).delQa(j, q1.id).expect(404)).body.code, 'QA_NOT_FOUND');
  assert.equal((await as(1).prep(j)).body.qas.length, 2);
});

test('사용자 A/B 분리 + 다른 사용자의 Q&A ID로 조회·수정·삭제 불가', async () => {
  const { db, post, as } = setup();
  const j = await post();
  const other = await post({ title: '다른 공고' });
  await as(1).save(j); await as(2).save(j); await as(1).save(other);

  await as(1).status(j, 'OFFER');
  await as(1).memo(j, 'A의 자소서', 'A의 포폴');
  const qa = (await as(1).addQa(j, { question: 'A의 질문' })).body;

  const b = (await as(2).prep(j)).body;
  assert.deepEqual([b.status, b.cover_letter_memo, b.portfolio_memo, b.qas.length], ['PLANNED', '', '', 0]);

  assert.equal((await as(2).editQa(j, qa.id, { question: '탈취' }).expect(404)).body.code, 'QA_NOT_FOUND');
  assert.equal((await as(2).delQa(j, qa.id).expect(404)).body.code, 'QA_NOT_FOUND');
  // 같은 사용자라도 다른 공고 경로로는 접근 불가
  assert.equal((await as(1).editQa(other, qa.id, { question: '경로 우회' }).expect(404)).body.code, 'QA_NOT_FOUND');
  const row = db.prepare('SELECT question FROM interview_qas WHERE id = ?').get(qa.id) as any;
  assert.equal(row.question, 'A의 질문');
});

test('저장 취소 → 기록 보존(접근은 409) → 재저장 시 상태·메모·Q&A 복원', async () => {
  const { post, as } = setup();
  const j = await post();
  await as(1).save(j);
  await as(1).status(j, 'INTERVIEW');
  await as(1).memo(j, '자소서', '포폴');
  await as(1).addQa(j, { question: '질문', answer: '답' });

  await as(1).unsave(j).expect(200);
  assert.equal((await as(1).prep(j).expect(409)).body.code, 'NOT_SAVED');
  assert.equal((await as(1).saved()).body.items.length, 0);

  await as(1).save(j).expect(200);
  const p = (await as(1).prep(j)).body;
  assert.deepEqual([p.status, p.cover_letter_memo, p.portfolio_memo, p.qas.length], ['INTERVIEW', '자소서', '포폴', 1]);
});

test('공고 삭제 시 연관 기록 수 안내 + 상태·메모·Q&A 함께 삭제', async () => {
  const { db, app, post, as } = setup();
  const j = await post();
  await as(1).save(j);
  await as(1).addQa(j, { question: 'q1' });
  await as(1).addQa(j, { question: 'q2' });
  assert.deepEqual((await request(app).get(`/api/jobs/${j}`)).body.related, { saved: 1, qas: 2 });
  await request(app).delete(`/api/jobs/${j}`).expect(200);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM interview_qas').get() as any).n, 0);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM saved_jobs').get() as any).n, 0);
});

test('서버 재시작(DB 재오픈) 후 상태·메모·Q&A 유지', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'careerfit-prep-'));
  const file = join(dir, 't.db');
  try {
    let db = openDb(file);
    let h = make(createApp(db));
    const j = await h.post();
    await h.as(2).save(j);
    await h.as(2).status(j, 'DOC_PASSED');
    await h.as(2).memo(j, '메모\n두 줄', '');
    await h.as(2).addQa(j, { question: '재시작 질문' });
    db.close();

    db = openDb(file);
    h = make(createApp(db));
    const p = (await h.as(2).prep(j).expect(200)).body;
    assert.deepEqual([p.status, p.cover_letter_memo, p.qas[0].question], ['DOC_PASSED', '메모\n두 줄', '재시작 질문']);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
