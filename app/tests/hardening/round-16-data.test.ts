import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

type Inputs = { workingTreeFingerprint: (r: string) => string; commitFingerprint: (r: string, rev?: string) => string }
const loadInputs = async (): Promise<Inputs> => import(pathToFileURL(join(root, 'scripts/measured-inputs.mjs')).href)

describe('round 16: data and tooling', () => {
  let repo = ''
  afterEach(() => { if (repo) rmSync(repo, { recursive: true, force: true }); repo = '' })

  // R16-data-02
  it('R16-data-02 fingerprint: a measured file whose path git quotes (non-ASCII, e.g. app/src/café.ts) is dropped from the working-tree fingerprint (ls-files prints "app/src/caf\\303\\251.ts", existsSync fails) but kept in the commit fingerprint, so metrics measured and committed together never pass check-metrics-fresh, and edits to that file go unnoticed', async () => {
    repo = mkdtempSync(join(tmpdir(), 'r16-fp-'))
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'core.quotepath=true', ...a], { cwd: repo, encoding: 'utf8' })
    git('init', '-q')
    mkdirSync(join(repo, 'app/src'), { recursive: true })
    writeFileSync(join(repo, 'app/src/main.ts'), 'export {}\n')
    writeFileSync(join(repo, 'app/src/café.ts'), 'export const x = 1\n')
    git('add', '-A')
    git('commit', '-qm', 'init')
    const { workingTreeFingerprint, commitFingerprint } = await loadInputs()
    expect(workingTreeFingerprint(repo)).toBe(commitFingerprint(repo))
  })

  // R16-data-03
  it('R16-data-03 metrics.mjs counts one failing Vitest test as 3: numFailedTestSuites counts every failed suite, i.e. the file AND each describe() around the failing test (vitest 5 json reporter, checked: 1 failing test in one describe -> numFailedTests 1, numFailedTestSuites 2), and the R15-tool-01 fix adds the two', () => {
    const src = read('scripts/metrics.mjs')
    // only suites that failed without a failing test (import crash, hook error) may be added
    expect(src).not.toMatch(/numFailedTests\s*\+\s*\(?\s*r\.numFailedTestSuites/)
  })

  // R16-data-04
  it('R16-data-04 metrics.mjs deletes only the old e2e.json before a run (R15-tool-01 "the old report is deleted first"): metrics/raw/app.json, ui.json and phpunit.xml are read even when this run wrote none (vitest config error, PHP fatal at boot), so the previous run\'s "0 failed" is published under the new fingerprint', () => {
    const src = read('scripts/metrics.mjs')
    const vitestFn = src.slice(src.indexOf('function vitest('), src.indexOf("log('app unit"))
    expect(vitestFn).toMatch(/rmSync\(\s*out\b/)
    const php = src.slice(src.indexOf("log('php tests')"), src.indexOf('metrics.phpTests ='))
    expect(php).toMatch(/rmSync\(\s*junit\b/)
  })
})
