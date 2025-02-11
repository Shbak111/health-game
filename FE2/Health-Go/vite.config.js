import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true
  },
  preview: {
    port: 3000,  // 이 줄 추가
    host: true,  // 이 줄 추가
    allowedHosts: ['i12e202.p.ssafy.io']
  },
  define: {
    global: {},
  }
})