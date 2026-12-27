import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Guards for round-14 fixes that first shipped without a test naming them (found by R15-claims-03).
 * Doc fixes are pinned by the corrected wording; behaviour fixes by the code that carries them
 * (the JSON 401 of R14-setup-05 is tested in legacy/tests/Feature/Hardening/Round14SetupTest.php).
 */
const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('round 14 follow-up guards', () => {
  it('R14-claims-08 no remark about a former colleague\'s role on the showcase', () => {
    expect(read('showcase/src/data/requirements.ts')).not.toMatch(/part-time lead/i)
  })
  it('R14-claims-10 ai-workflow says which numbers are generated, not "every number quoted anywhere"', () => {
    expect(read('docs/ai-workflow.md')).not.toMatch(/every number quoted anywhere/)
  })
  it('R14-claims-11 Pinia is claimed only where an island shares state', () => {
    expect(read('README.md')).not.toMatch(/Pinia per module/)
  })
  it('R14-claims-12 the combobox is documented for customers only', () => {
    expect(read('packages/ui/README.md')).toMatch(/`UiCombobox` \| Async search and pick \(customers\)/)
  })
  it('R14-claims-13 no "Live demo" link that opens a README', () => {
    expect(read('README.md')).not.toMatch(/\[Live demo\]\([^)]*README\.md/)
  })
  it('R14-claims-14 the showcase splits own-pass and reviewer defects', () => {
    expect(read('showcase/src/App.vue')).toMatch(/ownPass/)
  })
  it('R14-extras-09 Dependabot watched the compose images; since the repo went public for one application its update PRs are switched off (security alerts stay on)', () => {
    expect(existsSync(join(root, '.github/dependabot.yml'))).toBe(false)
    expect(read('docs/security.md')).not.toMatch(/Dependabot weekly/)
  })
  it('R14-extras-10 the rollback recorder cleans up on any exit and writes its poster', () => {
    const s = read('scripts/record-rollback.mjs')
    expect(s).toMatch(/process\.on\('exit'/)
    expect(s).toMatch(/rollback-poster\.jpg/)
  })
  it('R14-extras-11 ADR 0004 describes what is really stored (the payload, not a hash)', () => {
    expect(read('docs/adr/0004-idempotency-keys.md')).not.toMatch(/hash of the payload/)
  })
  it('R14-extras-12 the coaching doc no longer claims a template option was type-checked', () => {
    expect(read('docs/coaching/first-review.md')).not.toMatch(/`value="Sent"` option turn into a type error/)
  })
  it('R14-setup-04 the APP_KEY hint works without a container', () => {
    expect(read('.env.docker.example')).toMatch(/generate with: echo "base64:\$\(openssl rand -base64 32\)"/)
  })
  it('R14-setup-06 the documented showcase size matches the build (when built)', () => {
    const doc = Number(/about (\d+) MB/.exec(read('docs/deploy.md'))?.[1])
    const dist = join(root, 'showcase/dist')
    if (!existsSync(dist)) return
    const size = (dir: string): number => readdirSync(dir).reduce((a, n) => {
      const p = join(dir, n)
      return a + (statSync(p).isDirectory() ? size(p) : statSync(p).size)
    }, 0)
    expect(Math.abs(size(dist) / 1024 / 1024 - doc)).toBeLessThan(3)
  })
  it('R14-ux-09 the demo names each route in the title and moves focus to the new page', () => {
    const s = read('app/src/standalone/App.vue')
    expect(s).toMatch(/document\.title = `\$\{route\.value\.label\}/)
    expect(s).toMatch(/main\.value\?\.focus\(\)/)
    expect(s).toMatch(/<main id="main" ref="main" tabindex="-1"/)
  })
})
