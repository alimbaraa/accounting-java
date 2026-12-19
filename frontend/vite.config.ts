import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    // Dev proxy: the browser calls http://localhost:5173/api/...,
    // and Vite forwards it to Spring Boot on 8080. Same origin for the
    // browser, so no CORS is needed.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  // Same for `npm run preview` (the production build served locally).
  preview: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
