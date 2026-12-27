import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

/** Commit `input` two hours after a green measurement in a scratch repo; true when check-metrics-fresh still passes. */
function passesAfterChange(input: string): boolean {
  const dir = mkdtempSync(join(tmpdir(), 'r8-metrics-'))
  try {
    const git = (args: string[], date: string) =>
      execFileSync('git', ['-c', 'user.name=r8', '-c', 'user.email=r8@example.test', '-c', 'commit.gpgsign=false', ...args], {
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

describe('hardening round 8: static checks (published claims)', () => {
  it('R8-04 stale-metrics guard ("package and lock files added", R7-05) watches pnpm-lock.yaml but not legacy/composer.lock: a Laravel/Sanctum/Pennant upgrade changes the PHP suite metrics.mjs publishes, yet the old numbers pass CI', () => {
    // metrics.mjs publishes phpTests from `php artisan test`, which runs on the packages pinned in legacy/composer.lock
    expect(read('scripts/metrics.mjs')).toMatch(/metrics\.phpTests = /)
    expect(read('docs/hardening-log.md')).toMatch(/package and lock files added/)
    expect(passesAfterChange('pnpm-lock.yaml'), 'control: the JS lock file is guarded').toBe(false)
    expect(passesAfterChange('legacy/composer.lock'), 'PHP lock file changed after measuring, yet check-metrics-fresh passes').toBe(false)
  })
})
