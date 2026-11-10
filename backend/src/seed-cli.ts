// 실행: npm run seed  (DB_FILE 환경변수로 대상 DB 지정 가능)
import { DEFAULT_DB_FILE, openDb } from './db.js';
import { seedSample } from './seed.js';

const file = process.env.DB_FILE ?? DEFAULT_DB_FILE;
const db = openDb(file);
const r = seedSample(db);
db.close();
console.log(`[seed] ${file}`);
console.log(`[seed] 샘플 공고 ${r.jobsAdded}개 추가 (전체 ${r.total}개 중 나머지는 이미 있음), 샘플 저장 관계 ${r.savesAdded}건 추가`);
