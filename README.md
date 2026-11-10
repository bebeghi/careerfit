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
- `#/jobs` 공고 탐색(첫 화면) · `#/jobs/:id` 공고 상세
- `#/manage` 공고 관리 · `#/manage/new` 등록 · `#/manage/:id/edit` 수정

```bash
npm test           # 백엔드 API 테스트
npm run build      # 타입 체크 + 빌드
```

## 구조
```
backend/src/index.ts        서버 시작 (PORT, DB_FILE 환경변수 선택)
backend/src/app.ts          Express 앱, /api/health, /api/users
backend/src/db.ts           스키마 생성 + 데모 사용자
backend/src/routes/jobs.ts  공고 API + 입력 검증
backend/test/               API 테스트
frontend/src/App.tsx        헤더 + 화면 전환
frontend/src/router.ts      해시 라우팅
frontend/src/api.ts         API 호출
frontend/src/pages/         탐색·상세·관리·등록/수정·404
frontend/src/components/    공통 UI, 공고 카드, 등록·수정 공용 폼
frontend/src/lib/           날짜(Asia/Seoul), 입력 검증, 로딩 상태
```

## API (현재 구현)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | /api/jobs?sort=latest\|popular\|deadline | 공고 목록 (최신=게시일, 인기=저장 사용자 수, 마감임박=마감일·상시는 뒤) |
| GET | /api/jobs/:id | 공고 상세 (+ 연관 기록 수 `related`) · 없으면 404 |
| POST | /api/jobs | 공고 등록 (마감일 비우면 상시채용) |
| PUT | /api/jobs/:id | 공고 수정 |
| DELETE | /api/jobs/:id | 공고 삭제 — 장바구니·메모·면접 Q&A 기록도 한 트랜잭션으로 삭제 |

필수: 기업명·공고명·직무·게시일. 원문 URL은 http/https만, 마감일은 게시일 이후.
| GET | /api/users | 데모 사용자 목록 |
| GET | /api/health | 상태 확인 |

## DB 테이블
- `users` — 데모 사용자 (회원가입 대신)
- `jobs` — 공고. 자격요건/우대사항/자격증은 별도 컬럼, 줄바꿈으로 항목 구분
- `saved_jobs` — 사용자별 장바구니 (PK: user_id+job_id), 지원 상태, 자소서·포트폴리오 메모. 인기순 = 공고별 COUNT
- `interview_qas` — 사용자·공고별 면접 예상 질문/답변

## 진행 상황
- [x] 초기 설정, 공고 등록 → DB 저장 → 목록 조회, 정렬 3종 쿼리
- [x] 공통 헤더·메뉴, 공고 탐색·상세, 공고 관리(등록·수정·삭제)
- [ ] 장바구니 저장/취소 (데모 사용자 전환)
- [ ] 지원 상태 관리
- [ ] 준비 메모, 면접 Q&A
- [ ] 대시보드
- [ ] 시연용 샘플 데이터 (인기순 저장 데이터는 샘플임을 표기)

## 공개 배포 전 필요 (현재 범위 밖)
데모 사용자는 로컬 시연용이며 누구나 다른 사용자로 전환할 수 있습니다. 인터넷에 공개하려면
회원가입·로그인, 비밀번호 해시(bcrypt/argon2), 세션 또는 JWT, 요청자 본인 데이터만 접근하도록 하는 검증,
HTTPS, 요청 횟수 제한, DB 백업이 필요합니다.
