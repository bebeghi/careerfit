import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// 전체 스키마를 처음부터 만들어 둔다. (API는 단계별로 붙인다)
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL UNIQUE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS jobs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  company        TEXT NOT NULL,
  title          TEXT NOT NULL,
  position       TEXT NOT NULL DEFAULT '',
  url            TEXT NOT NULL DEFAULT '',
  posted_at      TEXT NOT NULL,              -- YYYY-MM-DD
  deadline       TEXT,                       -- YYYY-MM-DD, NULL = 상시채용
  requirements   TEXT NOT NULL DEFAULT '',   -- 자격요건 (줄바꿈 구분)
  preferred      TEXT NOT NULL DEFAULT '',   -- 우대사항 (줄바꿈 구분)
  certifications TEXT NOT NULL DEFAULT '',   -- 관련 자격증 (줄바꿈 구분)
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 사용자별 장바구니 + 지원 상태 + 준비 메모. 인기순 = job_id별 COUNT
CREATE TABLE IF NOT EXISTS saved_jobs (
  user_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id             INTEGER NOT NULL REFERENCES jobs(id)  ON DELETE CASCADE,
  status             TEXT NOT NULL DEFAULT 'PLANNED'
                     CHECK (status IN ('PLANNED','APPLIED','DOC_PASSED','INTERVIEW','OFFER','REJECTED')),
  cover_letter_memo  TEXT NOT NULL DEFAULT '',
  portfolio_memo     TEXT NOT NULL DEFAULT '',
  saved_at           TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, job_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_job ON saved_jobs(job_id);

CREATE TABLE IF NOT EXISTS interview_qas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id      INTEGER NOT NULL REFERENCES jobs(id)  ON DELETE CASCADE,
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

// 회원가입 대신 쓰는 데모 사용자 (화면에서 전환)
const DEMO_USERS = ['데모사용자1', '데모사용자2', '데모사용자3', '데모사용자4', '데모사용자5'];

export function openDb(file: string): DatabaseSync {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);

  const { n } = db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
  if (n === 0) {
    const insert = db.prepare('INSERT INTO users (name) VALUES (?)');
    for (const name of DEMO_USERS) insert.run(name);
  }
  return db;
}
