import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_DB_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'careerfit.db');

// 새 DB용 전체 스키마. 기존 DB는 아래 migrate()에서 빠진 컬럼만 추가한다.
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
  sample_key     TEXT,                       -- seed로 만든 가상 공고 식별자 (사용자 공고는 NULL)
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 사용자별 장바구니 + 지원 상태 + 준비 메모.
-- is_saved = 1 이 현재 장바구니에 있는 상태. 저장 취소는 0으로 바꿔 개인 기록을 보존한다.
-- 인기순 = job_id별 is_saved = 1 행 수 (PK로 사용자당 1행)
CREATE TABLE IF NOT EXISTS saved_jobs (
  user_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id             INTEGER NOT NULL REFERENCES jobs(id)  ON DELETE CASCADE,
  is_saved           INTEGER NOT NULL DEFAULT 1 CHECK (is_saved IN (0, 1)),
  status             TEXT NOT NULL DEFAULT 'PLANNED'
                     CHECK (status IN ('PLANNED','APPLIED','DOC_PASSED','INTERVIEW','OFFER','REJECTED')),
  cover_letter_memo  TEXT NOT NULL DEFAULT '',
  portfolio_memo     TEXT NOT NULL DEFAULT '',
  saved_at           TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, job_id)
);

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

const INDEXES = `
CREATE INDEX IF NOT EXISTS idx_saved_jobs_job ON saved_jobs(job_id, is_saved);
CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_sample_key ON jobs(sample_key);
`;

// 회원가입 대신 쓰는 데모 사용자 (화면에서 전환). 실제 로그인 아님.
const DEMO_USERS = ['데모사용자1', '데모사용자2', '데모사용자3'];

function hasColumn(db: DatabaseSync, table: string, col: string): boolean {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === col);
}

/** 기존 DB에 빠진 컬럼만 추가 (데이터 보존). 기존 저장 행은 모두 '저장 중'으로 간주 */
function migrate(db: DatabaseSync) {
  if (!hasColumn(db, 'saved_jobs', 'is_saved'))
    db.exec('ALTER TABLE saved_jobs ADD COLUMN is_saved INTEGER NOT NULL DEFAULT 1 CHECK (is_saved IN (0, 1))');
  if (!hasColumn(db, 'jobs', 'sample_key')) db.exec('ALTER TABLE jobs ADD COLUMN sample_key TEXT');
}

export function openDb(file: string): DatabaseSync {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  migrate(db);
  db.exec(INDEXES);

  // 데모 사용자가 없으면 생성 (이름 UNIQUE → 재실행해도 중복 없음, 기존 사용자 유지)
  const insert = db.prepare('INSERT OR IGNORE INTO users (name) VALUES (?)');
  for (const name of DEMO_USERS) insert.run(name);
  return db;
}
