import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  // En desarrollo /api va al backend Nest (puerto 3000).
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
