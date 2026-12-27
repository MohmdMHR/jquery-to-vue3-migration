import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

type Inputs = { workingTreeFingerprint: (r: string) => string; commitFingerprint: (r: string, rev?: string) => string }
const loadInputs = async (): Promise<Inputs> => import(pathToFileURL(join(root, 'scripts/measured-inputs.mjs')).href)

describe('round 17: data and tooling', () => {
  let repo = ''
  afterEach(() => { if (repo) rmSync(repo, { recursive: true, force: true }); repo = '' })

  const commitAll = (files: (dir: string) => void) => {
    repo = mkdtempSync(join(tmpdir(), 'r17-fp-'))
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, encoding: 'utf8' })
    git('init', '-q')
    mkdirSync(join(repo, 'app/src'), { recursive: true })
    writeFileSync(join(repo, 'app/src/main.ts'), 'export {}\n')
    files(repo)
    git('add', '-A')
    git('commit', '-qm', 'init')
  }

  // R17-data-02
  it('R17-data-02 fingerprint: a committed symlink under a measured path never matches: `git hash-object --stdin-paths` hashes the file the link points to, `ls-tree` records the link blob (its target path), so metrics measured and committed together fail check-metrics-fresh', async () => {
    commitAll((dir) => {
      writeFileSync(join(dir, 'app/src/target.ts'), 'export const x = 1\n')
      symlinkSync('target.ts', join(dir, 'app/src/alias.ts'))
    })
    const { workingTreeFingerprint, commitFingerprint } = await loadInputs()
    expect(workingTreeFingerprint(repo)).toBe(commitFingerprint(repo))
  })

  // R17-data-03
  it('R17-data-03 fingerprint: the -z fix (R16-data-02) is one-sided: paths still go to `hash-object --stdin-paths` newline-separated (a name with a newline crashes metrics.mjs: "could not open"), and ls-tree -z lines are cut at the first tab of the name (a name with a tab never matches)', async () => {
    commitAll((dir) => writeFileSync(join(dir, 'app/src/tab\there.ts'), 'export {}\n'))
    const { workingTreeFingerprint, commitFingerprint } = await loadInputs()
    expect(workingTreeFingerprint(repo)).toBe(commitFingerprint(repo))
    rmSync(repo, { recursive: true, force: true })
    commitAll((dir) => writeFileSync(join(dir, 'app/src/line\nbreak.ts'), 'export {}\n'))
    expect(() => workingTreeFingerprint(repo)).not.toThrow()
    expect(workingTreeFingerprint(repo)).toBe(commitFingerprint(repo))
  })

  // R17-data-04
  it('R17-data-04 metrics.mjs publishes a run that Vitest failed as passing: with an unhandled error (e.g. a leaked promise rejection after a test) vitest exits 1 while its JSON says success: true, 0 failed tests, 0 failed suites (vitest 5, checked); vitest() only logs the non-zero exit, so "all passing" is published while CI\'s test:coverage step is red', () => {
    const src = read('scripts/metrics.mjs')
    const vitestFn = src.slice(src.indexOf('function vitest('), src.indexOf("log('app unit"))
    const catchBlock = vitestFn.slice(vitestFn.indexOf('catch (e)'), vitestFn.indexOf('const r = JSON.parse'))
    // the exit status (or the unhandled-error count) must reach the recorded failures, not only the log
    expect(catchBlock).toMatch(/=|throw/)
  })

  // R17-data-05
  it('R17-data-05 metrics.mjs records `files: r.numTotalTestSuites`, which counts every describe() as a suite (the same root cause as R16-data-03): metrics.json says app 103 / ui 45 test files, the repo has 47 / 21', () => {
    const src = read('scripts/metrics.mjs')
    expect(src).not.toMatch(/files:\s*r\.numTotalTestSuites/)
  })
})
