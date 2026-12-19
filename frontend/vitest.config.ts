import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Tests run in Node with jsdom, a fake browser DOM. No real backend: each test
// replaces fetch with canned answers (see src/test/utils.tsx).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    unstubGlobals: true, // undo vi.stubGlobal('fetch', ...) after every test
    restoreMocks: true,
  },
})
