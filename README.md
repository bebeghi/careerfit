# 커리어핏 — 취업 지원 및 면접 준비 관리

관심 채용 공고를 장바구니에 모으고, 공고별 자격요건·우대사항·자격증을 한눈에 확인하는 웹 서비스 (졸업작품).

## 기술 구성
- Frontend: React 19 + TypeScript + Vite (5173)
- Backend: Node.js + Express + TypeScript (4000)
- Database: SQLite — Node 내장 `node:sqlite` (네이티브 빌드 없음), 파일 `backend/data/careerfit.db`

## 실행 (macOS)
```bash
node -v            # v22.13 이상 필요. 낮으면: nvm install 24 && nvm use 24
npm install        # 저장소 루트에서 한 번
npm run dev        # 백엔드 + 프론트 동시 실행
```
브라우저에서 http://localhost:5173 접속. 서버를 껐다 켜도 데이터는 DB 파일에 남습니다.
처음부터 다시 하려면 서버를 끄고 `backend/data/` 폴더를 지우면 됩니다.
다른 DB 파일을 쓰려면 `DB_FILE=/경로/test.db npm run dev`.

화면 주소 (해시 라우팅)
- `#/jobs` 공고 탐색(첫 화면) · `#/jobs/:id` 공고 상세 · `#/saved` 내 장바구니
- `#/manage` 공고 관리 · `#/manage/new` 등록 · `#/manage/:id/edit` 수정

### 시연용 샘플 데이터
```bash
npm run seed                          # 기본 DB(backend/data/careerfit.db)에 샘플 추가
DB_FILE=/경로/test.db npm run seed    # 다른 DB에 추가
```
- 서버를 실행하지 않아도 되고, 서버 시작 시에는 자동으로 넣지 않습니다.
- 여러 직군의 **가상 공고 12개**(기업명에 `(가상)`, 제목에 `[샘플]`, 원문 링크 없음)와 데모 사용자별 샘플 저장 관계를 추가합니다.
- 날짜는 실행한 날의 한국 날짜 기준(마감 전·당일·상시·마감 공고 포함)입니다.
- 다시 실행해도 중복으로 추가되지 않으며, 이미 있는 공고·저장 상태·메모·사용자가 등록한 공고는 바꾸지 않습니다.
- 인기순 시연은 이 샘플 저장 관계를 기반으로 하며, 화면에도 ‘샘플 공고·데모 사용자 기반 시연’ 안내가 표시됩니다.

```bash
npm test           # 백엔드 API 테스트 (임시 DB 사용)
npm run build      # 타입 체크 + 빌드
```

## 구조
```
backend/src/index.ts        서버 시작 (PORT, DB_FILE 환경변수 선택)
backend/src/app.ts          Express 앱, /api/health, /api/users
backend/src/db.ts           스키마 생성·마이그레이션 + 데모 사용자
backend/src/listing.ts      목록 검색·정렬 쿼리
backend/src/user.ts         X-User-Id 데모 사용자 확인
backend/src/routes/saved.ts 장바구니 API
backend/src/seed.ts         시연용 샘플 데이터 (npm run seed)
backend/src/routes/jobs.ts  공고 API + 입력 검증
backend/test/               API 테스트
frontend/src/App.tsx        헤더 + 화면 전환
frontend/src/router.ts      해시 라우팅
frontend/src/api.ts         API 호출
frontend/src/pages/         탐색·상세·관리·등록/수정·404
frontend/src/components/    공통 UI, 공고 카드, 등록·수정 공용 폼
frontend/src/lib/           날짜(Asia/Seoul), 입력 검증, 로딩 상태
```

## 데모 사용자 (실제 로그인 아님)
헤더 오른쪽 ‘시연용 · 데모 사용자’ 선택으로 사용자를 바꿉니다. 선택값은 브라우저 localStorage에 저장되고,
사용자별 요청은 `X-User-Id` 헤더로 보냅니다. 서버는 해당 사용자가 존재하는지만 확인하며 **비밀번호·로그인·권한 검사는 없습니다.**
누구나 다른 사용자로 전환할 수 있으므로 시연·로컬 전용입니다. 새 DB에는 데모사용자1~3이 자동으로 만들어집니다(기존 사용자는 유지).

## API (현재 구현)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | /api/jobs?sort=latest\|popular\|deadline&q= | 공고 목록 · 검색(기업명·공고명·직무). `X-User-Id`가 있으면 `saved` 포함 |
| GET | /api/jobs/:id | 공고 상세 (+ 연관 기록 수 `related`) · 없으면 404 |
| POST | /api/jobs | 공고 등록 (마감일 비우면 상시채용) |
| PUT | /api/jobs/:id | 공고 수정 |
| DELETE | /api/jobs/:id | 공고 삭제 — 장바구니·메모·면접 Q&A 기록도 한 트랜잭션으로 삭제 |
| GET | /api/saved?sort=&q= | 현재 사용자의 장바구니 (`X-User-Id` 필수) |
| PUT | /api/saved/:jobId | 장바구니 저장 (반복 요청해도 동일) |
| DELETE | /api/saved/:jobId | 저장 취소 — 장바구니 관계만 해제, 지원 상태·메모는 보존 (재저장 시 복원) |
| GET | /api/users | 데모 사용자 목록 |
| GET | /api/health | 상태 확인 |

정렬
- 최신순: 게시일 최신 → id
- 인기순: 현재 저장 중인 사용자 수 → 게시일 최신 → id
- 마감임박순: 마감 전(마감일 가까운 순, 당일 포함) → 상시채용 → 마감된 공고(최근 마감 순) → 게시일 최신 → id
- 날짜 판정은 Asia/Seoul 기준. 허용하지 않은 정렬값은 400.

`X-User-Id` 오류: 없음·형식 오류 400, 없는 사용자 404(`USER_NOT_FOUND`).

필수: 기업명·공고명·직무·게시일. 원문 URL은 http/https만, 마감일은 게시일 이후.

## DB 테이블
- `users` — 데모 사용자 (회원가입 대신)
- `jobs` — 공고. 자격요건/우대사항/자격증은 별도 컬럼, 줄바꿈으로 항목 구분. `sample_key`는 seed 가상 공고 식별용
- `saved_jobs` — 사용자별 장바구니 (PK: user_id+job_id로 중복 저장 방지), `is_saved`(1=저장 중, 0=취소·기록 보존), 지원 상태, 자소서·포트폴리오 메모. 인기순 = 공고별 `is_saved = 1` 수
- `interview_qas` — 사용자·공고별 면접 예상 질문/답변

기존 DB는 서버 시작 시 빠진 컬럼(`saved_jobs.is_saved`, `jobs.sample_key`)만 추가하며 데이터는 그대로 둡니다.

## 진행 상황
- [x] 초기 설정, 공고 등록 → DB 저장 → 목록 조회, 정렬 3종 쿼리
- [x] 공통 헤더·메뉴, 공고 탐색·상세, 공고 관리(등록·수정·삭제)
- [x] 데모 사용자 전환, 장바구니 저장/취소, 요건 펼치기, 검색·정렬, 샘플 데이터(seed)
- [ ] 지원 상태 관리
- [ ] 준비 메모, 면접 Q&A
- [ ] 대시보드

## 공개 배포 전 필요 (현재 범위 밖)
데모 사용자는 로컬 시연용이며 누구나 다른 사용자로 전환할 수 있습니다. 인터넷에 공개하려면
회원가입·로그인, 비밀번호 해시(bcrypt/argon2), 세션 또는 JWT, 요청자 본인 데이터만 접근하도록 하는 검증,
HTTPS, 요청 횟수 제한, DB 백업이 필요합니다.
