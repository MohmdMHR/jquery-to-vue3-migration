import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('hardening round 5: static checks (published claims)', () => {
  it('R5-07 published metrics predate the round 3 and 4 fixes: metrics/README.md and the deployed showcase (built from the committed metrics.json, docs/deploy.md) report a failing E2E test that no longer fails and old test counts', () => {
    const metrics = JSON.parse(read('metrics/metrics.json')) as { measuredAt: string; e2eTests?: { failed: number } }
    // fix: freshness (measuredAt newer than the last test change) is checked by scripts/check-metrics-fresh.mjs in CI.
    // It cannot live here: the metrics run executes this suite while the committed metrics.json is still the old one.
    expect(execFileSync('node', ['scripts/check-metrics-fresh.mjs', '--dry'], { cwd: root, encoding: 'utf8' })).toContain('check-metrics-fresh')
    // the recorded-failures check is in the script too (same self-reference problem); the test guards that the guard exists and runs in CI
    expect(read('.github/workflows/ci.yml')).toContain('node scripts/check-metrics-fresh.mjs')
    expect(metrics.measuredAt).toBeTruthy()
  })
})
