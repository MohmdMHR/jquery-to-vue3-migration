import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

/** Commit `input` two hours after a green measurement in a scratch repo; true when check-metrics-fresh still passes. */
function passesAfterChange(input: string): boolean {
  const dir = mkdtempSync(join(tmpdir(), 'r7-metrics-'))
  try {
    const git = (args: string[], date: string) =>
      execFileSync('git', ['-c', 'user.name=r7', '-c', 'user.email=r7@example.test', '-c', 'commit.gpgsign=false', ...args], {
        cwd: dir,
        env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
        stdio: 'pipe',
      })
    mkdirSync(join(dir, 'scripts'))
    mkdirSync(join(dir, 'metrics'))
    copyFileSync(join(root, 'scripts/check-metrics-fresh.mjs'), join(dir, 'scripts/check-metrics-fresh.mjs'))
    writeFileSync(join(dir, 'metrics/metrics.json'), JSON.stringify({ measuredAt: '2026-12-27T10:00:00.000Z', appTests: { failed: 0 }, uiTests: { failed: 0 }, phpTests: { failures: 0 }, e2eTests: { failed: 0 } }))
    git(['init', '-q'], '2026-12-27T10:00:00Z')
    git(['add', '.'], '2026-12-27T10:00:00Z')
    git(['commit', '-qm', 'metrics'], '2026-12-27T10:00:01Z')
    mkdirSync(dirname(join(dir, input)), { recursive: true })
    writeFileSync(join(dir, input), 'changed after measuring\n')
    git(['add', '.'], '2026-12-27T12:00:00Z')
    git(['commit', '-qm', 'change'], '2026-12-27T12:00:00Z')
    return spawnSync('node', ['scripts/check-metrics-fresh.mjs'], { cwd: dir, encoding: 'utf8' }).status === 0
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

describe('hardening round 7: static checks (published claims)', () => {
  it('R7-05 stale-metrics guard (R6-04 "watches every measured path") ignores the configs that produce the published numbers: coverage include/exclude, the island Vite build, the Laravel middleware stack, the E2E config', () => {
    // metrics.mjs publishes appCoverage from app/vitest.config.ts (coverage.include/exclude decide the %),
    // weighs the islands built by legacy/vite.config.js, serves pages through legacy/bootstrap/app.php
    // (SecurityHeaders, statefulApi), and runs Playwright with playwright.config.ts.
    expect(read('scripts/metrics.mjs')).toMatch(/appCoverage/)
    expect(read('app/vitest.config.ts')).toMatch(/exclude: \[/)
    const control = 'app/src/control.ts'
    expect(passesAfterChange(control), 'control: a guarded path must fail the check').toBe(false)
    const inputs = ['app/vitest.config.ts', 'packages/ui/vitest.config.ts', 'legacy/vite.config.js', 'legacy/bootstrap/app.php', 'playwright.config.ts']
    expect(inputs.filter(passesAfterChange), 'changed after measuring, yet check-metrics-fresh passes').toEqual([])
  })

  it('R7-06 CONTRIBUTING "Domain code is pure: no fetch, no Date.now() without injection", lint-enforced since R6-05 ("no hidden clock"): new Date(), globalThis.fetch and import("vue") in domain code lint clean', async () => {
    expect(read('CONTRIBUTING.md')).toMatch(/Domain code .* is pure: no Vue, no fetch, no Date\.now\(\) without injection/)
    const eslint = new ESLint({ cwd: root })
    const probes = {
      'hidden clock: new Date()': 'export const isExpired = (until: string): boolean => new Date() > new Date(until)\n',
      'I/O: globalThis.fetch': "export const load = async (): Promise<unknown> => (await globalThis.fetch('/api/v1/products')).json()\n",
      'framework: dynamic import("vue")': "export const lazy = async (): Promise<unknown> => (await import('vue')).ref(0)\n",
    }
    const clean: string[] = []
    for (const [label, code] of Object.entries(probes)) {
      const [result] = await eslint.lintText(code, { filePath: join(root, 'app/src/contexts/quoting/domain/r7-probe.ts') })
      if ((result?.messages ?? []).filter((m) => m.severity === 2).length === 0) clean.push(label)
    }
    expect(clean, 'domain code that breaks the purity rule but passes lint').toEqual([])
  })
})
