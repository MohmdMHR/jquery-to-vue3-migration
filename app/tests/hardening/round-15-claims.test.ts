import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
function files(dir: string, ext: RegExp): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = join(dir, name)
    if (statSync(join(root, rel)).isDirectory()) return name === 'node_modules' || name === 'dist' ? [] : files(rel, ext)
    return ext.test(name) ? [rel] : []
  })
}

describe('hardening round 15: claims vs reality', () => {
  // R15-claims-01
  it('R15-claims-01 CI step `node scripts/check-metrics-fresh.mjs` fails on HEAD: metrics were measured before the commit that bundled them with code (wall-clock measuredAt vs committer date), so the frontend job is red and e2e (needs: frontend) never runs', async () => {
    // fixed: the check compares a fingerprint of the measured files, not clocks. Proven in a throwaway repo:
    // measured and committed together = fresh; edited after measuring, then committed = stale (R15-tool-04)
    const { workingTreeFingerprint, commitFingerprint } = (await import(join(root, 'scripts/measured-inputs.mjs'))) as { workingTreeFingerprint: (r: string) => string; commitFingerprint: (r: string) => string }
    const dir = mkdtempSync(join(tmpdir(), 'fresh-'))
    const sh = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' })
    sh('init', '-q')
    sh('config', 'user.email', 'test@example.test')
    sh('config', 'user.name', 'test')
    mkdirSync(join(dir, 'app/src'), { recursive: true })
    writeFileSync(join(dir, 'app/src/a.ts'), 'export const a = 1\n')
    const measured = workingTreeFingerprint(dir)
    sh('add', '-A')
    sh('commit', '-qm', 'code and metrics together')
    expect(commitFingerprint(dir)).toBe(measured)
    writeFileSync(join(dir, 'app/src/a.ts'), 'export const a = 2\n')
    sh('commit', '-qam', 'edited after measuring')
    expect(commitFingerprint(dir)).not.toBe(measured)
    rmSync(dir, { recursive: true, force: true })
  })

  // R15-claims-02
  it('R15-claims-02 the mock server was removed in round 14, but README, docs/README.md and ADR 0006 still promise it', () => {
    const stale = ['README.md', 'docs/README.md', 'docs/adr/0006-openapi-contract-first.md'].filter((f) => /mock server|propose, (review, )?mock\b|\(mock server\)/i.test(read(f)))
    expect(stale).toEqual([])
  })

  // R15-claims-03
  it('R15-claims-03 README says every defect is "kept as a test" and the showcase says "each guarded by its test", yet 14 of the 48 round-14 ids (claims-08, 10-14; extras-09-12; setup-04-06; ux-09) have no test that names them', () => {
    const log = read('docs/hardening-log.md').split('## Round 14')[1] ?? ''
    const ids = new Set<string>()
    for (const line of log.split('\n').filter((l) => l.startsWith('| R14'))) {
      const cells = line.split('|')
      for (const m of `${cells[1]} ${cells[4]}`.matchAll(/R14-(\w+)-([\d/]+)/g)) for (const n of m[2]!.split('/').filter(Boolean)) ids.add(`${m[1]}-${n.padStart(2, '0')}`)
    }
    const tests = [...files('app/tests', /\.test\.ts$/), ...files('packages/ui/src', /\.test\.ts$/), ...files('legacy/tests', /Test\.php$/), ...files('e2e', /\.spec\.ts$/)]
      .filter((f) => !/round-15|Round15/.test(f))
      .map(read)
      .join('\n')
    const covered = (id: string) => {
      const [area, n] = id.split('-') as [string, string]
      if (new RegExp(`R14-${area}-(\\d+[/.,]+)*${n}\\b`).test(tests)) return true
      return [...tests.matchAll(new RegExp(`R14-${area}-(\\d+)\\.\\.(\\d+)`, 'g'))].some((r) => Number(n) >= Number(r[1]) && Number(n) <= Number(r[2]))
    }
    expect(ids.size).toBe(48)
    expect([...ids].filter((id) => !covered(id)).sort()).toEqual([])
  })

  // R15-claims-04
  it('R15-claims-04 issue-map L-001 is "Fixed" (= a test proves it) and cites mount.test.ts, which never checks per-island Pinia or window globals', () => {
    // fixed: L-001 now cites a test that mounts two islands and checks Pinia and window
    expect(read('docs/issue-map.md')).toMatch(/\| L-001 \|[^\n]*issue-map-proofs\.test\.ts` "L-001"[^\n]*\| Fixed \|/)
    expect(read('app/tests/issue-map-proofs.test.ts')).toMatch(/it\('L-001[^\n]*Pinia[^\n]*window/)
  })

  // R15-claims-05
  it('R15-claims-05 bottlenecks.md says the reference retry makes 3 attempts; since R14-data-01 the code makes up to 10', () => {
    const max = /\$attempt >= (\d+)/.exec(read('legacy/app/Http/Controllers/Api/V1/QuoteController.php'))?.[1]
    // the doc now describes the locked counter (R15-data-02); if it ever states an attempt count, it must match the code
    const doc = /retry \((?:up to )?(\d+) attempts/.exec(read('docs/bottlenecks.md'))?.[1]
    if (doc !== undefined) expect(doc).toBe(max)
    else expect(read('docs/bottlenecks.md')).toMatch(/per-year counter row locked/)
  })

  // R15-claims-06
  it('R15-claims-06 legacy/ISSUES.md L-039 points at routes/web.php:29, which after the round-14 route changes is the legacy group, not the unthrottled login route', () => {
    const where = /\| L-039 \|[^\n]*`routes\/web\.php:(\d+)`/.exec(read('legacy/ISSUES.md'))?.[1]
    const line = read('legacy/routes/web.php').split('\n')[Number(where) - 1] ?? ''
    expect(line).toMatch(/L-039/)
  })

  // R15-claims-07
  it('R15-claims-07 issue-map L-039 cites docs/90-day-plan.md for the login migration, which never mentions the login', () => {
    // fixed: the cited plan is the one that schedules the login
    const cited = /\| L-039 \|[^\n]*`(docs\/[\w-]+\.md)`/.exec(read('docs/issue-map.md'))?.[1] ?? ''
    expect(read(cited)).toMatch(/\| Login \|/)
  })

  // R15-claims-08
  it('R15-claims-08 the showcase says "most migrated pages ship more bytes"; metrics.json has all four heavier (round 14 corrected the perf doc, not the page)', () => {
    const m = JSON.parse(read('metrics/metrics.json')) as { pages: { legacy: { totalGzip: number }; migrated: { totalGzip: number } }[] }
    const allHeavier = m.pages.every((p) => p.migrated.totalGzip > p.legacy.totalGzip)
    expect(allHeavier && /most migrated pages ship more bytes/.test(read('showcase/src/App.vue'))).toBe(false)
  })

  // R15-claims-09
  it('R15-claims-09 accessibility.md says contrast is checked by "axe in real Chrome on all stories (0 violations)", but nothing in the repo runs axe on the stories (jsdom tests disable color-contrast)', () => {
    // fixed: the doc claims only what runs (E2E axe on pages; the stories panel is manual)
    expect(read('docs/accessibility.md')).not.toMatch(/axe in real Chrome on all stories/)
    expect(read('docs/accessibility.md')).toMatch(/Storybook a11y panel for stories \(manual\)/)
  })

  // R15-claims-10
  it('R15-claims-10 ISSUES.md "Reproduce" sends readers to /legacy/quotes/create with no login, but since round 14 it needs the staff account (guests are redirected)', () => {
    const quoting = read('legacy/ISSUES.md').split('## Reproduce')[1]?.split('\n').find((l) => l.includes('/legacy/quotes/create')) ?? ''
    expect(quoting).toMatch(/staff@example\.test/)
  })

  // R15-claims-11
  it('R15-claims-11 CONTRIBUTING API table omits the `status` filter that GET /api/v1/quotes accepts (and the coaching doc presents as merged)', () => {
    const row = read('CONTRIBUTING.md').split('\n').find((l) => l.includes('`/api/v1/quotes?')) ?? ''
    expect(read('legacy/app/Http/Controllers/Api/V1/QuoteController.php')).toMatch(/'status' =>/)
    expect(row).toMatch(/status=/)
  })
})
