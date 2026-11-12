# 커리어핏 — 취업 지원 및 면접 준비 관리

관심 채용 공고를 장바구니에 모으고, 공고별 자격요건·우대사항·자격증을 한눈에 확인하는 웹 서비스 (졸업작품).

## 기술 구성
- Frontend: React 19 + TypeScript + Vite (5173)
- Backend: Node.js + Express + TypeScript (4000)
- Database: SQLite — Node 내장 `node:sqlite` (네이티브 빌드 없음), 파일 `backend/data/careerfit.db`
- 로컬 Docker: Docker Compose — Nginx(web) + Express(backend) + SQLite named volume ([Docker로 실행](#docker로-실행-로컬))

## 실행
```bash
node -v            # v22.13 이상 필요 (node:sqlite 사용). 낮으면: nvm install 24 && nvm use 24
npm ci             # 저장소 루트에서 한 번 (package-lock.json 기준 설치)
npm run dev        # 개발 실행: 백엔드(4000) + 프론트(5173) 동시 실행
```
브라우저에서 http://localhost:5173 접속. 서버를 껐다 켜도 데이터는 DB 파일에 남습니다.
처음부터 다시 하려면 서버를 끄고 `backend/data/` 폴더를 지우면 됩니다.
다른 DB 파일을 쓰려면 `DB_FILE=/경로/test.db npm run dev`.

화면 주소 (해시 라우팅)
- `#/jobs` 공고 탐색(첫 화면) · `#/jobs/:id` 공고 상세 · `#/saved` 내 장바구니(`?status=`·`?sort=` 지정 가능) · `#/dashboard` 대시보드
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
- 데모 사용자별로 지원 상태를 다양하게 넣어 대시보드를 바로 시연할 수 있습니다(새로 만드는 저장 관계에만 적용).
- 인기순 시연은 이 샘플 저장 관계를 기반으로 하며, 화면에도 ‘샘플 공고·데모 사용자 기반 시연’ 안내가 표시됩니다.

```bash
npm test           # 백엔드 API 테스트 (임시·메모리 DB 사용, 실제 DB 변경 없음)
npm run build      # 타입 체크 + 프로덕션 빌드 (backend/dist, frontend/dist)
```

### 프로덕션 빌드로 실행
```bash
npm run build
npm start          # 백엔드 backend/dist(4000) + 빌드된 화면 vite preview(4173)
```
브라우저에서 http://localhost:4173 접속. 화면 서버가 `/api` 요청을 백엔드로 전달합니다.

| 환경변수 | 기본값 | 용도 |
|---|---|---|
| `PORT` | 4000 | 백엔드 포트 |
| `DB_FILE` | `backend/data/careerfit.db` | SQLite 파일 경로 (seed·dev·start 공통) |
| `API_URL` | `http://localhost:4000` | 프론트(dev·preview)가 `/api`를 전달할 백엔드 주소 |

예) 다른 포트·임시 DB로 실행: `PORT=4100 API_URL=http://localhost:4100 DB_FILE=/tmp/test.db npm start`

검증 기록: [docs/verification.md](docs/verification.md)

## Docker로 실행 (로컬)
Nginx(화면 + `/api` 전달), Express(API), SQLite 볼륨으로 구성됩니다. Node를 설치하지 않아도 실행할 수 있습니다.

준비물: 실행 중인 Docker 엔진과 Docker Compose v2(`docker compose` 명령). 예) Docker Desktop

```bash
# 저장소 루트에서
docker compose -p careerfit -f compose.yaml up -d --build   # 빌드 + 실행
```
브라우저에서 http://127.0.0.1:8080 접속. backend가 healthy가 된 뒤 web이 시작하므로 처음에는 30초 정도 걸릴 수 있습니다.

| 서비스 | 역할 | 포트 |
|---|---|---|
| `web` | React 빌드 결과 제공(Nginx 1.30), `/api` 요청을 backend로 전달(`/api` 접두사 유지) | `127.0.0.1:8080` → 80 (이 컴퓨터에서만 접속) |
| `backend` | Express API(`node dist/index.js`, 비루트 `node` 사용자) | 4000 (호스트에 공개하지 않음) |
| 볼륨 `careerfit_db-data` | SQLite DB `/data/careerfit.db`(+ WAL·SHM) | — |

`-p careerfit`은 프로젝트 이름입니다. 오타가 나면 다른 이름의 컨테이너·볼륨이 새로 만들어지므로 명령을 복사해 쓰세요.

### 상태·로그 확인
```bash
docker compose -p careerfit -f compose.yaml ps                      # backend·web 모두 (healthy)
curl -fsS http://127.0.0.1:8080/api/health                          # {"ok":true}
docker compose -p careerfit -f compose.yaml logs --tail 50 backend
docker compose -p careerfit -f compose.yaml logs --tail 50 web
```

### 종료와 재실행
```bash
docker compose -p careerfit -f compose.yaml down     # 일반 종료: 컨테이너·네트워크만 제거
docker compose -p careerfit -f compose.yaml up -d    # 다시 실행 (코드를 바꿨으면 --build 추가)
```
DB는 컨테이너가 아니라 named volume `careerfit_db-data`에 저장됩니다. 그래서 `down` 후 다시 실행하거나
`--build --force-recreate`로 컨테이너를 새로 만들어도 공고·장바구니·지원 준비 기록이 유지됩니다.
backend는 종료 신호(SIGTERM)를 받으면 진행 중 요청을 마치고 DB를 닫은 뒤 종료합니다.
**`down -v`는 볼륨까지 지우므로 일반 종료에 쓰지 않습니다.**

### 데이터
- Docker는 로컬 개발 DB(`backend/data/careerfit.db`)를 쓰지 않고 빈 새 DB로 시작합니다. 이미지에도 DB를 넣지 않습니다.
- 데모사용자1~3은 backend가 시작할 때 자동으로 만들어집니다. 공고는 0건으로 시작합니다.
- 시연용 샘플 공고는 자동으로 넣지 않습니다. 필요하면 실행 중인 backend에서 한 번 실행합니다(다시 실행해도 중복 추가 없음).
```bash
docker compose -p careerfit -f compose.yaml exec backend node --disable-warning=ExperimentalWarning dist/seed-cli.js
```
  컨테이너 작업 폴더는 `/app/backend`이고, 대상 DB는 환경변수 `DB_FILE=/data/careerfit.db`입니다.

### 8080이 이미 사용 중일 때
```bash
lsof -nP -iTCP:8080 -sTCP:LISTEN     # 사용 중인 프로세스 확인 (종료하지 말고 CareerFit 포트를 바꿉니다)
```
`compose.yaml`의 `web` → `ports`에서 앞쪽 호스트 포트만 바꿉니다. 예) `"127.0.0.1:8081:80"` → http://127.0.0.1:8081

### DB 초기화 (의도적으로 데이터를 모두 지울 때만)
공고·장바구니·지원 상태·메모·면접 Q&A가 **모두 삭제되며 되돌릴 수 없습니다.** 일반 종료와는 다른 작업입니다.
```bash
docker compose -p careerfit -f compose.yaml down
docker volume ls --filter name=^careerfit_db-data$   # 지울 대상이 CareerFit 볼륨인지 확인
docker volume rm careerfit_db-data
docker compose -p careerfit -f compose.yaml up -d    # 빈 DB로 다시 시작
```

### Docker 관련 파일
```
compose.yaml            서비스(backend·web), 볼륨, 공개 포트
backend/Dockerfile      백엔드 빌드 → 운영 의존성 + dist만 담은 실행 이미지
docker/web.Dockerfile   프론트 빌드 → Nginx 이미지
docker/nginx.conf       정적 파일·캐시, /api → backend:4000 전달
.dockerignore           node_modules·빌드 산출물·DB·.env 제외
```

## 구조
```
backend/src/index.ts        서버 시작 (PORT, DB_FILE 환경변수 선택)
backend/src/app.ts          Express 앱, /api/health, /api/users
backend/src/db.ts           스키마 생성·마이그레이션 + 데모 사용자
backend/src/listing.ts      목록 검색·정렬 쿼리
backend/src/user.ts         X-User-Id 데모 사용자 확인
backend/src/routes/saved.ts 장바구니 API
backend/src/routes/prep.ts  지원 준비 API (상태·메모·면접 Q&A)
backend/src/routes/dashboard.ts 대시보드 집계 API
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

## 대시보드 (`#/dashboard`)
현재 데모 사용자의 **장바구니에 저장 중인 공고만** 서버에서 집계합니다(저장 취소한 공고 제외).
- 저장한 공고: 저장 중인 공고 수 (= 지원 상태 6종 건수의 합)
- 지원한 공고: 현재 상태가 ‘지원 예정’이 아닌 공고 수. **현재 상태 기준**이며 과거 지원 이력을 세지 않습니다.
- 마감 임박: 마감일이 오늘 ~ 7일 뒤(양 끝 포함, Asia/Seoul)인 공고. 상시채용·이미 마감된 공고 제외.
  목록은 최대 5개(마감일 가까운 순, 같으면 최근 등록 순)이고 더 있으면 장바구니 마감임박순으로 이동합니다.
- 지원 상태 6종은 0건도 표시하며, 항목을 누르면 해당 상태 필터가 적용된 장바구니(`#/saved?status=APPLIED` 등)로 이동합니다.

## 지원 준비 (공고 상세 하단)
장바구니에 저장한 공고에서만 사용할 수 있습니다. 저장하지 않은 공고에는 ‘저장하고 지원 준비 시작’ 버튼이 보입니다.
- **지원 상태**: 지원 예정 / 지원 완료 / 서류 합격 / 면접 / 최종 합격 / 불합격. 처음 저장하면 ‘지원 예정’.
  장바구니 카드에서도 바꿀 수 있고, 장바구니의 ‘전체·상태별’ 필터는 검색·정렬과 함께 적용됩니다.
- **준비 메모**: 자기소개서 메모·포트폴리오 메모(각 최대 10,000자). 자동 저장되지 않으며 ‘메모 저장’을 눌러야 저장됩니다. 비운 채 저장하면 지워집니다.
- **면접 Q&A**: 질문(필수, 500자) + 답변(선택, 10,000자). 최신 등록순, 등록·수정·삭제 가능.
- 저장하지 않은 메모·Q&A 입력이 있으면 화면 이동·사용자 전환·저장 취소 전에 확인창이 뜹니다. 새로고침·탭 닫기는 브라우저 기본 경고.
- 저장 취소해도 상태·메모·Q&A는 지워지지 않고, 다시 저장하면 복원됩니다. 공고 자체를 삭제하면 함께 삭제됩니다.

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
| GET | /api/saved?sort=&q=&status= | 현재 사용자의 장바구니 + 상태별 개수 (`X-User-Id` 필수, status: ALL·PLANNED·APPLIED·DOC_PASSED·INTERVIEW·OFFER·REJECTED) |
| PUT | /api/saved/:jobId | 장바구니 저장 (반복 요청해도 동일) |
| DELETE | /api/saved/:jobId | 저장 취소 — 장바구니 관계만 해제, 지원 상태·메모는 보존 (재저장 시 복원) |
| GET | /api/prep/:jobId | 지원 준비 조회 (상태·메모·Q&A) |
| PUT | /api/prep/:jobId/status | 지원 상태 변경 `{ status }` |
| PUT | /api/prep/:jobId/memo | 메모 저장 `{ cover_letter_memo, portfolio_memo }` (빈 문자열 = 지우기) |
| POST | /api/prep/:jobId/qas | 면접 Q&A 등록 `{ question, answer }` |
| PUT / DELETE | /api/prep/:jobId/qas/:qaId | 면접 Q&A 수정·삭제 |
| GET | /api/dashboard | 대시보드 집계 (`X-User-Id` 필수): saved_count, applied_count, deadline_soon_count, status_counts, deadline_soon(최대 5) |
| GET | /api/users | 데모 사용자 목록 |
| GET | /api/health | 상태 확인 |

정렬
- 최신순: 게시일 최신 → id
- 인기순: 현재 저장 중인 사용자 수 → 게시일 최신 → id
- 마감임박순: 마감 전(마감일 가까운 순, 당일 포함) → 상시채용 → 마감된 공고(최근 마감 순) → 게시일 최신 → id
- 날짜 판정은 Asia/Seoul 기준. 허용하지 않은 정렬값은 400.

`X-User-Id` 오류: 없음·형식 오류 400, 없는 사용자 404(`USER_NOT_FOUND`).

지원 준비 API 규칙: 사용자는 `X-User-Id`(서버 검증)로만 정하고 요청 본문의 user_id는 무시합니다.
없는 공고 404(`JOB_NOT_FOUND`), 저장하지 않은(또는 저장 취소한) 공고 409(`NOT_SAVED`),
없거나 다른 사용자의 Q&A 404(`QA_NOT_FOUND`), 입력 오류 400(`VALIDATION`, 필드별 `errors`).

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
- [x] 지원 상태 관리, 준비 메모, 면접 Q&A
- [x] 대시보드, UI 정리
- [x] Docker Compose 로컬 실행 (Nginx + Express + SQLite 볼륨)

## 공개 배포 전 필요 (현재 범위 밖)
데모 사용자는 로컬 시연용이며 누구나 다른 사용자로 전환할 수 있습니다. 인터넷에 공개하려면
회원가입·로그인, 비밀번호 해시(bcrypt/argon2), 세션 또는 JWT, 요청자 본인 데이터만 접근하도록 하는 검증,
HTTPS, 요청 횟수 제한, DB 백업이 필요합니다.
