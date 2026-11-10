import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 백엔드 주소 (기본 http://localhost:4000). 다른 포트로 실행할 때: API_URL=http://localhost:4100
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': API_URL }, // 프론트 → 백엔드 API
  },
  // vite preview(프로덕션 빌드 확인)도 같은 프록시 사용
  preview: { port: 4173, proxy: { '/api': API_URL } },
});
