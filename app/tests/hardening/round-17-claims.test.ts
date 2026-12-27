import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
function files(dir: string, ext: RegExp): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = join(dir, name)
    if (['vendor', 'node_modules', 'dist'].includes(name)) return []
    if (statSync(join(root, rel)).isDirectory()) return files(rel, ext)
    return ext.test(name) ? [rel] : []
  })
}

describe('hardening round 17: claims after the round-16 fixes', () => {
  // R17-claims-02
  it('R17-claims-02 legacy/ISSUES.md limits in-place legacy changes to "hardening rounds 14 and 15", but round 16 changed Legacy/PortalController.php in place (R16-sec-01)', () => {
    const intro = read('legacy/ISSUES.md').split('## ')[0] ?? ''
    const r16InPlace = [...files('legacy/app/Http/Controllers/Legacy', /\.php$/), ...files('legacy/resources/views/legacy', /\.php$/)].filter((f) => /R16-/.test(read(f)))
    const namesOnly14and15 = /hardening rounds 14 and 15/.test(intro) && !/(?<!\d)16(?!\d)/.test(intro)
    expect(namesOnly14and15 ? r16InPlace : []).toEqual([])
  })

  // R17-claims-03
  it('R17-claims-03 R16-claims-05 says the reviewers are now called AI agents, but the generated README hardening block and docs/README.md still say plain "fresh reviewers" / "independent reviewers"', () => {
    const hardeningBlock = /<!-- hardening:start -->([\s\S]*?)<!-- hardening:end -->/.exec(read('README.md'))?.[1] ?? ''
    const plain = [
      /fresh reviewers that had not/.test(hardeningBlock) && !/\bAI\b/.test(hardeningBlock) ? 'README.md hardening block' : null,
      /independent reviewers/.test(read('docs/README.md')) ? 'docs/README.md' : null,
    ].filter(Boolean)
    expect(plain).toEqual([])
  })
})
