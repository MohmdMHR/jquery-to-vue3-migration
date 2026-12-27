import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Guards for round-16 wording and comment fixes that first shipped without a test (found by R17-claims-01). */
const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('round 16 follow-up guards', () => {
  it('R16-claims-03 the money claim says what is proven (the shared fixture cases), not that the sides cannot disagree', () => {
    expect(read('README.md')).not.toMatch(/can't disagree on a price/)
    expect(read('scripts/readme-numbers.mjs')).toMatch(/money\.valid\.length\} hand-computed totals and \$\{money\.invalid\.length\} must-reject cases/)
  })
  it('R16-claims-04 the 30-save race is presented as measured once by hand', () => {
    expect(read('docs/bottlenecks.md')).toMatch(/measured once by hand on MySQL 8\.4/)
    expect(read('docs/hardening-log.md')).toMatch(/measured once by hand on MySQL 8\.4/)
  })
  it('R16-claims-05 the reviewers are called AI agents everywhere they are described', () => {
    for (const f of ['README.md', 'docs/README.md', 'docs/hardening-log.md', 'showcase/src/App.vue']) expect(read(f), f).toMatch(/AI reviewer agents/)
    expect(read('README.md')).not.toMatch(/rounds of fresh reviewers that/)
  })
  it('R16-claims-06 rollback is claimed per system, since quote builder and quote list share one switch', () => {
    expect(read('README.md')).toMatch(/Any system goes back to its old version in seconds/)
    expect(read('README.md')).not.toMatch(/Any page goes back/)
  })
  it('R16-claims-07 the three AI-sounding phrases are gone', () => {
    const text = read('README.md') + read('showcase/src/App.vue') + read('scripts/readme-numbers.mjs')
    expect(text).not.toMatch(/Working code, not slides/)
    expect(text).not.toMatch(/in seconds, on the same address, with no release/)
    expect(text).not.toMatch(/so it can't come back/)
  })
  it('R16-data-05 the issue map describes L-025 by the locked counter', () => {
    expect(read('docs/issue-map.md')).toMatch(/\| L-025 \|[^\n]*Per-year counter row locked in the save transaction/)
  })
  it('R16-data-06 CI no longer claims the freshness check reads commit dates', () => {
    expect(read('.github/workflows/ci.yml')).not.toMatch(/reads commit dates/)
  })
})
