import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/**/*.test.ts', 'src/**/*.stories.ts', 'src/test/**', 'src/hardening/**'],
      reporter: ['text-summary', 'json-summary'],
      // floors: CI fails if library coverage drops (R3-10)
      thresholds: { lines: 92, statements: 90, functions: 90, branches: 85 },
    },
  },
})
