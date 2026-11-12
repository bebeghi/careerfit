# 커리어핏 검증 기록 (5단계)

- 검증일: 2026-11-11 (KST)
- 대상 커밋: `cc32de2` + 이번 수정 커밋
- 검증 환경: **Linux 클라우드 작업 환경** (Node v22.23.4, npm 10.9, 헤드리스 Chromium/Playwright). macOS에서 직접 실행한 검증은 아닙니다.
- 데이터: 모든 검증은 임시 DB(`DB_FILE`)와 메모리 DB로 수행. 실제 `backend/data/careerfit.db`는 읽거나 바꾸지 않음.
- 포트: 검증용 별도 포트 사용 (API 4100, 화면 preview 4173).

## 1. 깨끗한 설치·빌드
커밋 내용만 임시 폴더로 꺼내(`git archive`, node_modules·dist·DB 제외) README 순서대로 실행.

| 명령 | 결과 |
|---|---|
| `npm ci` | 통과 (취약점 0) |
| `npx tsc --noEmit` (backend), `npx tsc -b` (frontend) | 통과 |
| `npm test` | 33/33 통과 (수정 후 고정 날짜 테스트 포함 36/36) |
| `npm run build` | 통과 |
| `PORT=4100 API_URL=http://localhost:4100 DB_FILE=… npm start` | 백엔드 dist + preview 정상 응답 |

## 2. 자동 테스트 (`npm test`, 36개)
- 공고 CRUD·검증·404, 삭제 시 연관 기록 트랜잭션 삭제
- 데모 사용자 헤더 검증(누락 400·형식 400·없는 사용자 404)
- 사용자 A/B 저장·상태·메모·Q&A 분리, 타인 Q&A ID 수정·삭제 차단(404)
- 반복 저장·취소, 저장 취소 → 재저장 시 상태·메모·Q&A 복원, 인기순은 활성 저장만
- 검색(기업·공고명·직무, LIKE 특수문자), 정렬 3종 동률 규칙, 상태 필터 조합
- 대시보드: 활성 저장만, 상태 합계 = 저장 수, 지원한 공고 = 지원 예정 제외, 마감 임박 범위·정렬·최대 5개
- **고정 기준 시각 테스트**(실행일 무관): 2026-03-01 00:30 KST(UTC로는 2/28)에서 한국 날짜 판정, 마감 당일 유효, 오늘~7일 뒤 포함·어제·8일 뒤·상시 제외, 한국 자정 경과 시 마감 그룹 이동
- 기존 DB 마이그레이션 데이터 보존, DB 재오픈 후 유지, seed 재실행 중복·덮어쓰기 없음

## 3. seed (CLI, 임시 DB)
사용자 공고·메모 작성 → `npm run seed` → 샘플 공고에 상태·메모·Q&A 작성 및 저장 취소 → `npm run seed` 재실행.
결과: 공고 13개(샘플 12 + 사용자 1), 샘플 키 중복 0, 사용자 공고·메모 유지, 변경한 상태·메모·Q&A 유지, 저장 취소 상태 유지 — 통과.

## 4. 브라우저 검증 (프로덕션 빌드, `npm start`)
- 핵심 흐름: 공고 등록 → 탐색 검색·상세 → 저장 → 요건 펼치기 → 상태 변경 → 메모 저장 → Q&A 등록·수정·삭제 → 대시보드 집계 → 저장 취소(보존 안내) → 재저장 복원 — 통과
- 공고 수정, 삭제 취소(유지), 삭제 확인창 안내 수 = 실제 연관 기록 수(저장 취소 후 보존 기록 포함), 삭제 후 0건, 없는 공고 상세·수정 404 — 통과
- 사용자 A/B 상태 분리, 미저장 입력 상태에서 이동·사용자 전환·저장 취소 거부 시 화면·사용자·입력 유지 / 승인 시 이동 — 통과
- API 실패 시 입력 유지·오류 안내, 대시보드 오류 시 0건 대신 오류·재시도, 사용자 전환 중 늦은 응답 무시 — 통과
- 키보드: 검색 Enter 제출, 저장 버튼 Space 토글, 포커스 표시 — 통과
- 모든 화면 새로고침, 375px·1280px 가로 넘침·메뉴 겹침 없음, 긴 제목·URL·메모·Q&A 줄바꿈 — 통과
- 콘솔: 의도적으로 만든 404·500 외 오류 없음, 예상 밖 실패 API 요청 없음
- 서버 정상 종료(SIGTERM) 후 같은 DB로 재시작 → 상태·메모·Q&A 동일 — 통과
- 중복 클릭(저장·Q&A·상태 선택)은 4단계 이전 브라우저 검증에서 확인(같은 코드)

## 5. 이번에 수정한 문제
1. 프론트 `/api` 프록시 대상이 4000으로 고정 → 다른 포트로 실행·검증 불가. `API_URL` 환경변수 지원(dev·preview 공통)
2. 프로덕션 실행 방법 부재 → 루트 `npm start`(백엔드 dist + vite preview) 추가, README에 실행·환경변수 정리
3. 빌드 산출물 `frontend/tsconfig.tsbuildinfo`가 Git에 추적됨 → 추적 해제, `.gitignore`에 `*.tsbuildinfo`
4. 공고 삭제 확인창 문구가 저장 취소 후 보존 중인 기록까지 '장바구니 저장'으로 표현 → 실제 삭제 대상과 일치하도록 문구 수정
5. 날짜 경계 테스트가 실행일 기준이라 경계 시각 검증이 없음 → 고정 기준 시각 테스트 3개 추가

## 6. 미확인 항목
- macOS 실제 브라우저(Safari·Chrome)에서의 수동 확인
- 새로고침·탭 닫기 시 브라우저 기본 이탈 경고 창 자체 (경고 조건 활성화만 확인)
- 실제 사용자 DB(`backend/data/careerfit.db`)에 대한 마이그레이션 실행 (검증은 1단계 스키마로 만든 임시 DB로 대체)

## 7. 3분 핵심 시연 순서
사전 준비: `npm ci && npm run seed && npm run dev` → http://localhost:5173
1. **공고 탐색**(30초): 샘플 안내 확인 → ‘개발’ 검색 → 인기순·마감임박순 전환(D-Day·상시·마감 배지)
2. **공고 관리**(30초): ‘+ 공고 등록’ → 기업·공고명·직무·마감일·자격요건 입력 → 등록
3. **상세 → 지원 준비**(60초): 등록한 공고 상세 → ‘저장하고 지원 준비 시작’ → 상태 ‘지원 완료’ → 자기소개서 메모 저장 → 면접 질문 추가
4. **내 장바구니**(30초): ‘요건 펼치기’로 자격요건·우대사항·자격증 비교 → 상태 필터 ‘지원 완료’
5. **대시보드**(20초): 저장·지원·마감 임박 수, 상태 막대 클릭 → 필터된 장바구니
6. **데모 사용자 전환**(10초): 데모사용자2로 바꾸면 장바구니·대시보드가 분리됨 (실제 로그인 아님, 공개 배포 시 접근 제한 필요)

## 8. Docker 로컬 실행 검증 (macOS)
- 검증일: 2026-11-11 (KST), 최종 확인 2026-11-12
- 환경: MacBook Air (Apple Silicon, aarch64), Docker Desktop(엔진·Compose 동작 확인, 버전 미기록), Chrome
- 대상: 커밋 `834242d` + Docker 구성 변경(이 기록과 같은 커밋)
- 범위: 로컬 Docker까지. EC2·HTTPS·인증은 포함하지 않음
- 데이터: 로컬 개발 DB(`backend/data/`)는 사용하지 않음(`.dockerignore`로 이미지에서 제외, Docker는 별도 볼륨). 검증 중 볼륨 삭제·prune 없음
- Docker 명령은 사용자가 맥에서 직접 실행했고, 아래 값은 그 실행 결과임

### 8-1. 구성
| 서비스 | 이미지 | 호스트 공개 | 저장소 |
|---|---|---|---|
| `web` | `docker/web.Dockerfile` → `node:22-bookworm-slim` 빌드 + `nginx:1.30-alpine` | `127.0.0.1:8080` → 80 | — |
| `backend` | `backend/Dockerfile` → `node:22-bookworm-slim` 빌드·런타임, `USER node` | 없음 (4000은 Compose 내부만) | `careerfit_db-data` → `/data` |

### 8-2. 백엔드 단독 컨테이너 (임시 리소스: `careerfit-backend:local`, `careerfit-backend-check`, `careerfit-backend-check-data`)
| 확인 | 결과 |
|---|---|
| `docker build -f backend/Dockerfile -t careerfit-backend:local .` | 성공 |
| `docker run -d ... -p 127.0.0.1:14000:4000 -v careerfit-backend-check-data:/data` | `Up (healthy)` |
| `GET /api/health` | `{"ok":true}` |
| `POST /api/jobs` → `GET /api/jobs/1` | 201, 같은 공고 재조회 |
| 컨테이너 사용자·`/data` 소유권 | `uid=1000(node)`, DB·WAL·SHM `1000 1000` |
| `docker stop` | 로그 `SIGTERM 수신, 종료 중...` → `종료 완료` |

보조 확인(클라우드 작업 환경, Linux arm64·Node 22, Docker 아님): 런타임 설치(`npm ci --omit=dev -w backend`) 75개 패키지(express 계열만),
`npm test` 36/36, SIGTERM 2회 연속·SIGINT·keep-alive 연결 상태에서 정상 종료(exit 0).

### 8-3. Nginx + 백엔드 (임시 리소스: `careerfit-web:local`, `careerfit-web-check`, `careerfit-web-check-net`)
| 확인 | 결과 |
|---|---|
| `docker build -f docker/web.Dockerfile -t careerfit-web:local .` | 성공 |
| `nginx -t` | `syntax is ok`, `test is successful` |
| `GET /` | 200 `text/html`, `Cache-Control: no-cache` |
| `GET /api/health` | `{"ok":true}` |
| `GET /api`, `GET /api/no-such-path` | 404 `application/json` `{"message":"없는 API입니다."}` (HTML로 바뀌지 않음) |
| `X-User-Id` 전달 | 헤더 없음 400 `USER_REQUIRED`, 사용자1 저장 후 `/api/saved` total 1·사용자2 total 0, 999는 404 `USER_NOT_FOUND` |
| 해시 asset | 200, `Cache-Control: public, max-age=31536000, immutable` |
| 없는 asset | 404 (장기 캐시 헤더 없음) |
| 브라우저 | 공고 조회·등록·수정·저장, 사용자 전환, `#/saved`·`#/dashboard`·`#/jobs/1` 새로고침·직접 접속, 같은 오리진 `/api` 요청, 실패 요청·CORS 오류 없음 |

### 8-4. Docker Compose (`-p careerfit -f compose.yaml`)
| 확인 | 결과 |
|---|---|
| `config --quiet` | `compose OK` |
| `up -d --build` | `careerfit_default`·`careerfit_db-data` 생성, backend Healthy 후 web Started |
| `ps` | backend `4000/tcp`(호스트 미공개), web `127.0.0.1:8080->80/tcp`, 둘 다 healthy |
| 마운트·권한 | `volume careerfit_db-data -> /data`, `uid=1000(node)`, DB·WAL·SHM `1000 1000` |
| 새 DB | 데모사용자1~3 자동 생성, 공고 0건(seed 미실행) |

테스트 데이터(브라우저·API로 입력): 공고 1번(기업 `영속성검증`, 공고명 `0000`, 직무 `DevOps`, 마감 2026-11-20),
사용자1 저장, 지원 상태 `DOC_PASSED`, 면접 Q&A 1건(`볼륨이 유지되나요?`), 자소서·포트폴리오 메모 2개.
사용자1 대시보드 `saved_count 1`·`applied_count 1`·`deadline_soon_count 0`(마감 임박 기준 7일 밖).
사용자2: `GET /api/prep/1` 409 `NOT_SAVED`, 대시보드 `saved_count 0`. 공고는 공용 데이터라 사용자2에게도 공고와 `저장 인원 1명`이 보이며, 준비 기록은 보이지 않음.

| 구간 | web 컨테이너 ID | backend 컨테이너 ID | 볼륨 | 데이터 |
|---|---|---|---|---|
| 최초 `up -d --build` | `a2dcbb44800d` | `2383b83e37d2` | `careerfit_db-data` | 기준 |
| `down`(-v 없음) → `up -d` | `8314bd64a7ae` | `eada6df2ca1c` | 같은 볼륨 | 공고·저장·`DOC_PASSED`·Q&A·대시보드 집계·사용자2 분리 유지 |
| `up -d --build --force-recreate` | `41261080e6ed` | `400ef34d7f9b` | 같은 볼륨 | 위 항목 + 메모 2개 유지 |

메모는 첫 재생성 이후에 입력했으므로, 메모 유지는 마지막 구간(재빌드·강제 재생성)에서 확인함.

### 8-5. 기존 Docker 프로젝트 영향
- `groovy-grafana`(devgroovy): ID `9acdec8aef35…`, `running`, StartedAt `2026-11-10T19:59:13.310578543Z`, RestartCount 0 — 3단계 전후, 4단계 시작·종료 시 모두 동일 (2026-11-12 변경은 8-7 참고)
- 바로핏(`backend_baro_postgres-data` 등): 변경 명령을 실행하지 않음. 상태 비교는 하지 않음

### 8-6. 참고·미확인
- 4단계 첫 실행에서 프로젝트 이름 오타(`-p carrerfit`)로 별도 프로젝트가 만들어짐 → `down`(-v 없음)으로 컨테이너·네트워크만 제거, 볼륨 `carrerfit_db-data`는 보존(미사용). 이후 `careerfit`으로 다시 검증
- 보존 중인 임시 리소스: 이미지 `careerfit-backend:local`·`careerfit-web:local`, 컨테이너 `careerfit-backend-check`·`careerfit-web-check`(정지), 볼륨 `careerfit-backend-check-data`·`carrerfit_db-data`, 네트워크 `careerfit-web-check-net`
- 미실행: Docker 안 seed 명령, README의 DB 초기화 명령, x86_64(EC2 등) 이미지 빌드
- 미기록: Docker Desktop·Compose 버전
- 공개 배포 전 처리: 응답 헤더 `X-Powered-By: Express` 노출

### 8-7. 최종 확인 (2026-11-12)
4단계 이후 Docker 구성·Nginx·백엔드 실행·DB 설정 파일 변경 없음 → 재생성·영속성 결과(8-4)는 재사용하고, 현재 상태만 다시 확인함.

| 확인 | 결과 |
|---|---|
| `docker compose -p careerfit -f compose.yaml config --quiet` | `compose OK` |
| `ps` (처음) | 서비스 없음 — 확인 시점에 Compose 서비스가 내려가 있었음(원인 미확인) |
| `up -d` | `careerfit_default` 생성, backend Healthy 후 web Started, 새 컨테이너 web `47eb580d72f9`·backend `a5da591c850b` |
| `ps` | backend `Up (healthy)` `4000/tcp`(호스트 미공개), web `Up (healthy)` `127.0.0.1:8080->80/tcp` |
| `curl -fsS http://127.0.0.1:8080/api/health` | `{"ok":true}` |
| 사용자1 `GET /api/prep/1` | `DOC_PASSED`, 메모 `자소서-영속성`·`포폴-영속성`, Q&A 1건 — 새 컨테이너에서도 유지 |
| 사용자2 `GET /api/dashboard` | `saved_count 0` — 분리 유지 |
| 볼륨 | `careerfit_db-data`·`careerfit-backend-check-data`·`carrerfit_db-data` 모두 보존 |

브라우저 점검은 이번에는 위 API 확인으로 대체함(화면 동작은 8-3·4단계 브라우저 확인 기준).

- 확인 시작 시 임시 컨테이너 `careerfit-backend-check`(restart 정책 없음)가 실행 중이었음(원인 미확인) → 해당 컨테이너만 `docker stop`
- `groovy-grafana`: ID 동일(`9acdec8aef35…`), `running`, RestartCount 0. StartedAt이 `2026-11-12T00:42:43Z`로 바뀜 — Docker 재시작 시점과 일치하며, CareerFit 검증 명령은 이 컨테이너를 대상으로 하지 않음
