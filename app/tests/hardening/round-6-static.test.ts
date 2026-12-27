import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('hardening round 6: static checks (published claims)', () => {
  it('R6-04 stale-metrics guard (R5-07) ignores inputs the metrics depend on: a change to the shared fixtures, the Blade island shells, the legacy assets, the API routes or the seeder after measuring keeps CI green', () => {
    // metrics.mjs runs the PHP suite (ValidationContractTest has one case per fixture row), weighs and Lighthouses
    // the Blade pages (legacy/resources/views, legacy/public/legacy-assets) served by legacy/routes on a seeded DB.
    const inputs = [
      'contracts/fixtures/validation-cases.json',
      'legacy/resources/views/app/layout.blade.php',
      'legacy/public/legacy-assets/js/quote.js',
      'legacy/routes/api.php',
      'legacy/database/seeders/DatabaseSeeder.php',
      'app/src/control.ts', // control: a guarded path, must fail the check (proves the harness works)
    ]
    const unguarded: string[] = []
    for (const input of inputs) {
      const dir = mkdtempSync(join(tmpdir(), 'r6-metrics-'))
      try {
        const git = (args: string[], date: string) =>
          execFileSync('git', ['-c', 'user.name=r6', '-c', 'user.email=r6@example.test', '-c', 'commit.gpgsign=false', ...args], {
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
        // the input changes two hours after the measurement
        mkdirSync(dirname(join(dir, input)), { recursive: true })
        writeFileSync(join(dir, input), 'changed after measuring\n')
        git(['add', '.'], '2026-12-27T12:00:00Z')
        git(['commit', '-qm', 'change'], '2026-12-27T12:00:00Z')
        const run = spawnSync('node', ['scripts/check-metrics-fresh.mjs'], { cwd: dir, encoding: 'utf8' })
        if (run.status === 0) unguarded.push(input)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    }
    expect(unguarded, 'control path must be guarded').not.toContain('app/src/control.ts')
    expect(unguarded, 'changed after measuring, yet check-metrics-fresh passes').toEqual([])
  })

  it('R6-05 docs say lint stops domain code from using fetch (architecture.md "ESLint … (no Vue, no fetch)", walkthrough "Lint stops domain code from importing Vue or fetch"); a domain file calling fetch() and Date.now() lints clean', async () => {
    expect(read('docs/architecture.md')).toMatch(/no fetch/)
    const eslint = new ESLint({ cwd: root })
    const code = "export async function price(): Promise<number> {\n  const r = await fetch('/api/v1/products')\n  return (await r.json()).length + Date.now()\n}\n"
    const [result] = await eslint.lintText(code, { filePath: join(root, 'app/src/contexts/quoting/domain/r6-probe.ts') })
    const rules = (result?.messages ?? []).map((m) => m.ruleId)
    expect(rules.length, 'fetch() and an un-injected Date.now() in domain code pass lint').toBeGreaterThanOrEqual(2)
  })

  it('R6-06 CONTRIBUTING.md (the team contract) still defines "staff" as "a user with no customer_id"; since R2-P1 staff needs is_staff, so a staff account made per the doc gets 403 on the whole quoting API', () => {
    const contributing = read('CONTRIBUTING.md')
    expect(contributing).not.toMatch(/a user with no `customer_id`/)
    expect(contributing, 'the is_staff flag that the staff gate checks is not documented').toMatch(/is_staff/)
  })

  it('R6-07 hardening log says "OpenAPI documents the rate limit on every route"; only POST /onboarding/applications lists a 429 (TooManyRequests is defined but referenced by no operation)', () => {
    expect(read('docs/hardening-log.md')).toMatch(/OpenAPI documents the rate limit on every route/)
    const yaml = read('contracts/openapi.yaml')
    const pathsBlock = yaml.slice(yaml.indexOf('\npaths:'), yaml.indexOf('\ncomponents:'))
    const operations = [...pathsBlock.matchAll(/^ {4}(get|post|put|delete):/gm)].length
    const with429 = [...pathsBlock.matchAll(/^ {8}'429':/gm)].length
    expect(operations).toBe(10)
    expect(with429, 'operations that document a 429').toBe(operations)
  })
})
