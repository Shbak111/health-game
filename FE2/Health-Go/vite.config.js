import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

//브랜치 이동 후 체크를 위한 주석
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      }
    }
  },
  preview: {
    port: 3000,
    host: true,
    allowedHosts: ['i12e202.p.ssafy.io']
  },
  define: {
    global: {},
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true,
    minify: 'terser',
    terserOptions: {
      compress: {
        // drop_console: true,  // 배포 시 console.log 제거
      },
    },
  }
}))