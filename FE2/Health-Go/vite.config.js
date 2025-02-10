import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''), // "/api" 제거 후 백엔드로 전달
      },
    },
  },
  preview: {
    allowedHosts: ['i12e202.p.ssafy.io'],
  },
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(process.env.VITE_API_URL), // ✅ VITE_API_URL을 빌드 시점에 적용
  },
});