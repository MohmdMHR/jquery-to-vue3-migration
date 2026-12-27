import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
      setupFiles: ['./tests/setup.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,vue}'],
        exclude: ['src/**/*.test.ts', 'src/standalone/**', 'src/shared/api/schema.d.ts'],
        reporter: ['text-summary', 'json-summary', 'html'],
        // floors, not targets: CI fails if coverage drops (R3-10). Raise them as tests grow.
        thresholds: { lines: 65, statements: 65, functions: 45, branches: 45 },
      },
    },
  }),
)
