# syntax=docker/dockerfile:1
# CareerFit 백엔드(Express) 이미지
# 빌드 컨텍스트는 저장소 루트:  docker build -f backend/Dockerfile -t careerfit-backend:local .

# ---- 1) 빌드: TypeScript → backend/dist ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
# npm workspaces: 루트 manifest·lockfile과 모든 workspace manifest가 있어야 npm ci가 lockfile과 일치한다
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY backend/tsconfig.json backend/
COPY backend/src backend/src
RUN npm run build -w backend

# ---- 2) 런타임: 백엔드 운영 의존성 + 빌드 결과만 ----
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    DB_FILE=/data/careerfit.db
WORKDIR /app
# frontend는 manifest만 복사 (lockfile 검증용, 소스·의존성은 설치하지 않음)
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev -w backend \
 && npm cache clean --force
COPY --from=build /app/backend/dist backend/dist
# DB 디렉터리: 새 named volume이 처음 마운트될 때 이 소유권(node)을 이어받는다
RUN mkdir -p /data && chown node:node /data
USER node
WORKDIR /app/backend
# 백엔드 API 포트 (호스트에 직접 공개하지 않고 Compose 내부에서 Nginx가 연결 예정)
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "--disable-warning=ExperimentalWarning", "dist/index.js"]
