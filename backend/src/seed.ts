import type { DatabaseSync } from 'node:sqlite';
import { addDays, seoulToday } from './date.js';
import type { STATUSES } from './listing.js';

type Status = (typeof STATUSES)[number];

/*
 * 시연용 가상 공고 12개 + 데모 사용자별 샘플 저장 관계.
 * - 명시적으로 `npm run seed`로만 실행 (서버 시작 시 실행되지 않음)
 * - sample_key로 식별 → 재실행해도 중복 없음, 이미 있는 공고(사용자가 수정했더라도)는 건드리지 않음
 * - 저장 관계는 INSERT OR IGNORE → 사용자가 바꾼 저장 상태·지원 상태·메모를 덮어쓰지 않음
 * - 대시보드 시연용으로 데모 사용자별 지원 상태를 다양하게 지정 (새로 만드는 저장 관계에만 적용)
 * - 기업명은 모두 '(가상)' 표기, 원문 링크는 비워 둠 (실제 공고처럼 보이는 링크 금지)
 * - 날짜는 실행 시점의 한국 날짜 기준
 */
type Sample = {
  key: string; company: string; title: string; position: string;
  posted: number; deadline: number | null; // 오늘 기준 일수 (null = 상시채용)
  requirements: string; preferred: string; certifications: string;
  savedBy: number[]; // 데모사용자 번호 (1~3)
  status?: Record<number, Status>; // 사용자별 지원 상태 (없으면 PLANNED)
};

const SAMPLES: Sample[] = [
  { key: 'S01', company: '한빛전자(가상)', title: '[샘플] 2026 하반기 신입 공채', position: '품질관리',
    posted: -10, deadline: 0, requirements: '4년제 학사 이상\n품질·산업공학 관련 전공', preferred: '6시그마 교육 이수\n영어 회화 가능', certifications: '품질경영기사', savedBy: [1, 2, 3], status: { 1: 'INTERVIEW', 2: 'DOC_PASSED', 3: 'APPLIED' } },
  { key: 'S02', company: '누리소프트(가상)', title: '[샘플] 백엔드 개발자 신입', position: '백엔드 개발',
    posted: -3, deadline: 5, requirements: 'Java 또는 Node.js 사용 경험\nSQL 기본 이해\nGit 협업 경험', preferred: 'AWS 사용 경험\nDocker 사용 경험\n개인 프로젝트 배포 경험', certifications: '정보처리기사', savedBy: [1, 2], status: { 1: 'APPLIED' } },
  { key: 'S03', company: '그린마켓(가상)', title: '[샘플] 온라인 마케팅 상시채용', position: '마케팅',
    posted: -7, deadline: null, requirements: 'SNS 채널 운영 경험', preferred: 'GA4 활용 가능\n콘텐츠 기획 포트폴리오', certifications: 'GAIQ', savedBy: [2, 3], status: { 2: 'APPLIED', 3: 'INTERVIEW' } },
  { key: 'S04', company: '바다물류(가상)', title: '[샘플] 물류 운영 관리자', position: '물류 운영',
    posted: -5, deadline: 12, requirements: '운전면허 1종 보통\n엑셀 활용 가능', preferred: '물류센터 근무 경험', certifications: '물류관리사', savedBy: [1], status: { 1: 'OFFER' } },
  { key: 'S05', company: '하늘회계법인(가상)', title: '[샘플] 회계 보조 인턴', position: '회계·재무',
    posted: -20, deadline: -2, requirements: '상경계열 전공\n전산회계 자격 보유', preferred: 'ERP 사용 경험', certifications: '전산회계 1급\n재경관리사', savedBy: [3], status: { 3: 'REJECTED' } },
  { key: 'S06', company: '새봄병원(가상)', title: '[샘플] 병동 간호사 채용', position: '간호',
    posted: -4, deadline: 9, requirements: '간호사 면허 소지\n3교대 근무 가능', preferred: '중환자실 실습 경험', certifications: '간호사 면허\nBLS', savedBy: [1, 3], status: { 1: 'DOC_PASSED' } },
  { key: 'S07', company: '푸른디자인(가상)', title: '[샘플] UI/UX 디자이너', position: '디자인',
    posted: -1, deadline: 20, requirements: 'Figma 활용 가능\n디자인 포트폴리오 제출', preferred: '디자인 시스템 구축 경험', certifications: '', savedBy: [] },
  { key: 'S08', company: '미래교육(가상)', title: '[샘플] 교육 콘텐츠 기획자', position: '교육 기획',
    posted: -2, deadline: null, requirements: '교육 관련 전공 또는 경험', preferred: '이러닝 콘텐츠 제작 경험', certifications: '평생교육사', savedBy: [1] },
  { key: 'S09', company: '한결건설(가상)', title: '[샘플] 현장 공무 신입', position: '건축·토목',
    posted: -15, deadline: -6, requirements: '건축·토목 관련 전공', preferred: 'AutoCAD 활용 가능', certifications: '건축기사\n토목기사', savedBy: [] },
  { key: 'S10', company: '도담카페(가상)', title: '[샘플] 매장 관리 매니저', position: '매장 관리',
    posted: -6, deadline: 1, requirements: '서비스업 경력 1년 이상', preferred: '바리스타 경험', certifications: '바리스타 2급', savedBy: [2] },
  { key: 'S11', company: '온새미로은행(가상)', title: '[샘플] 리테일 금융 신입', position: '금융 영업',
    posted: -8, deadline: 5, requirements: '4년제 학사 이상', preferred: '금융권 인턴 경험\n고객 응대 경험', certifications: '투자자산운용사\n신용분석사', savedBy: [2, 3], status: { 2: 'REJECTED', 3: 'OFFER' } },
  { key: 'S12', company: '다온데이터(가상)', title: '[샘플] 데이터 분석가', position: '데이터 분석',
    posted: 0, deadline: 30, requirements: 'SQL 활용 가능\nPython 데이터 분석 경험', preferred: 'Tableau·Power BI 사용 경험\n통계 전공', certifications: 'ADsP\nSQLD', savedBy: [] },
];

export function seedSample(db: DatabaseSync, today = seoulToday()) {
  const findJob = db.prepare('SELECT id FROM jobs WHERE sample_key = ?');
  const insJob = db.prepare(
    `INSERT INTO jobs (sample_key, company, title, position, url, posted_at, deadline, requirements, preferred, certifications)
     VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?)`,
  );
  const findUser = db.prepare('SELECT id FROM users WHERE name = ?');
  const insSave = db.prepare('INSERT OR IGNORE INTO saved_jobs (user_id, job_id, status) VALUES (?, ?, ?)');

  let jobsAdded = 0;
  let savesAdded = 0;
  db.exec('BEGIN');
  try {
    for (const s of SAMPLES) {
      const existing = findJob.get(s.key) as { id: number } | undefined;
      let jobId = existing?.id;
      if (!jobId) {
        jobId = Number(insJob.run(
          s.key, s.company, s.title, s.position, addDays(today, s.posted),
          s.deadline === null ? null : addDays(today, s.deadline), s.requirements, s.preferred, s.certifications,
        ).lastInsertRowid);
        jobsAdded++;
        // 새로 만든 공고에만 샘플 저장 관계를 붙인다 (기존 공고의 저장 상태는 사용자 몫)
        for (const n of s.savedBy) {
          const u = findUser.get(`데모사용자${n}`) as { id: number } | undefined;
          if (u) savesAdded += Number(insSave.run(u.id, jobId, s.status?.[n] ?? 'PLANNED').changes);
        }
      }
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return { jobsAdded, savesAdded, total: SAMPLES.length };
}
