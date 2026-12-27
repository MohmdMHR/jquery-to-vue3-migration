import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
function files(dir: string, ext: RegExp): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = join(dir, name)
    if (statSync(join(root, rel)).isDirectory()) return name === 'vendor' || name === 'node_modules' ? [] : files(rel, ext)
    return ext.test(name) ? [rel] : []
  })
}

describe('hardening round 16: claims vs reality after the wording pass', () => {
  // R16-claims-01
  it('R16-claims-01 README and showcase now say the 26 legacy sinks are "places where a user\'s text could be injected", but several of the counted sinks only ever receive constant text', () => {
    // the same files and regex scripts/metrics.mjs counts for hygiene.htmlInjection.legacy
    const legacy = [...files('legacy/public/legacy-assets', /\.js$/).filter((f) => !f.includes('vendor')), ...files('legacy/resources/views/legacy', /\.php$/)]
    const constantOnly = legacy.flatMap((f) =>
      read(f)
        .split('\n')
        // .html('') / .html('<span>fixed text</span>') / .html(rows.length): no user text can reach these
        .filter((l) => /\.html\(\s*(?:'[^'+]*'|"[^"+]*"|\w+\.length)\s*\)/.test(l))
        .map((l) => `${f}: ${l.trim()}`),
    )
    const claimsUserText = /places where a user's text could be injected/.test(read('README.md')) || /places user text could be injected/.test(read('showcase/src/App.vue'))
    // either the wording goes back to "HTML injection sinks" (what metrics.mjs counts) or no counted sink is constant-only
    expect(claimsUserText ? constantOnly : []).toEqual([])
  })

  // R16-claims-02
  it('R16-claims-02 legacy/ISSUES.md says fixes are "never in place, with one exception: the access-control containment from hardening round 14", but round 15 changed legacy controllers and views in place too', () => {
    const legacyCode = [...files('legacy/app/Http/Controllers/Legacy', /\.php$/), ...files('legacy/resources/views/legacy', /\.php$/)]
    const r15InPlace = legacyCode.filter((f) => /R15[- ]/.test(read(f)))
    const issues = read('legacy/ISSUES.md')
    const onlyR14 = /never in place, with one exception: the access-control containment from hardening round 14/.test(issues) && !/round 15/i.test(issues.split('## ')[0] ?? '')
    expect(onlyR14 ? r15InPlace : []).toEqual([])
  })
})
