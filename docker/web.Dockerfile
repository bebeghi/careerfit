# syntax=docker/dockerfile:1
# CareerFit 프론트(React 정적 파일 + Nginx) 이미지
# 빌드 컨텍스트는 저장소 루트:  docker build -f docker/web.Dockerfile -t careerfit-web:local .

# ---- 1) 빌드: React → frontend/dist (백엔드 이미지와 같은 Node 계열) ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
# npm workspaces: 루트 manifest·lockfile과 모든 workspace manifest로 재현 가능한 설치
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY frontend/ frontend/
# 실제 프로젝트 빌드 명령: tsc -b && vite build
RUN npm run build -w frontend

# ---- 2) 런타임: Nginx stable(1.30.x) + 정적 결과물 + 설정만 ----
FROM nginx:1.30-alpine AS runtime
RUN rm -rf /usr/share/nginx/html/*
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
# 정적 화면만 확인 (백엔드 상태와 분리)
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1/"]
