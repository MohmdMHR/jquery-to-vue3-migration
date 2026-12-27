import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Guards for round-15 fixes that are configuration or wording (behaviour is tested in the Round15*Test.php files and the round-15 specs). */
const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('round 15 follow-up guards', () => {
  it('R15-sec-06 git-ignored legacy .env.* files never reach the Docker image', () => {
    expect(read('.dockerignore')).toMatch(/^legacy\/\.env\.\*$/m)
    expect(read('docker/Dockerfile')).toMatch(/rm -f \.env \.env\.\*/)
  })
  it('R15-data-02 quote references come from a locked per-year counter, documented as such', () => {
    expect(read('legacy/app/Models/Quote.php')).toMatch(/quote_counters'\)->where\('year', \$year\)->lockForUpdate\(\)/)
    expect(read('docs/bottlenecks.md')).toMatch(/per-year counter row locked inside the save transaction/)
  })
  it('R15-data-03 the business-timezone comment no longer claims a new-year offset', () => {
    expect(read('app/src/shared/domain/business-time.ts')).not.toMatch(/already 1 January/)
  })
  it('R15-claims-12 ISSUES.md names the round-14 containment as the one in-place change', () => {
    expect(read('legacy/ISSUES.md')).toMatch(/never in place, with one set of exceptions: the security containment/)
  })
  it('R15-claims-13 the showcase claims Pinia only where an island shares state', () => {
    expect(read('showcase/src/data/requirements.ts')).not.toMatch(/Pinia stores per context/)
  })
  it('R15-tool-04 the freshness check compares a fingerprint of the measured files with the commit', () => {
    expect(read('scripts/check-metrics-fresh.mjs')).toMatch(/commitFingerprint/)
    expect(read('scripts/metrics.mjs')).toMatch(/inputs: workingTreeFingerprint\(root\)/)
  })
  it('R15-tool-05 no leftover config from removed parts', () => {
    expect(read('pnpm-workspace.yaml')).not.toMatch(/scarf/)
    expect(existsSync(join(root, '.github/dependabot.yml'))).toBe(false) // removed entirely: no stale comment left to drift
  })
})
