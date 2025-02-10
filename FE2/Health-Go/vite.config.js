import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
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
   allowedHosts: ['i12e202.p.ssafy.io']
 },
 define: {
   global: {},
 }
})
