import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

/** Lowest PHP version (as major*10000+minor*100+patch) a composer constraint like ">=8.4.1" or "^8.3" accepts. */
function floor(constraint: string): number {
  // every alternative ("|" / "||") must be satisfiable; the lowest alternative is what the doc version has to meet
  const alts = constraint.split(/\|\|?/).map((a) => a.trim())
  const mins = alts.map((a) => {
    const m = /(\d+)\.(\d+)(?:\.(\d+))?/.exec(a)
    return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3] ?? 0) : 0
  })
  return Math.min(...mins)
}

describe('hardening round 13: static', () => {
  it('R13-01 docs/local-setup.md: "PHP 8.3+" and the LAMP step "apt install php8.3 …" cannot install the locked dependencies: composer.lock pins Symfony 8 (requires PHP >= 8.4.1), so `composer install` refuses on PHP 8.3 and vendor/composer/platform_check.php would fatal', () => {
    const doc = read('docs/local-setup.md')
    // fix: read whatever version the docs, the LAMP apt line and composer.json state, then check the lock against it
    const docVersion = /PHP (\d+)\.(\d+)\+/.exec(doc)
    const aptVersion = /apt install [^\n]*php(\d+)\.(\d+) /.exec(doc)
    const composerPhp = /\^(\d+)\.(\d+)(?:\.(\d+))?/.exec((JSON.parse(read('legacy/composer.json')) as { require: Record<string, string> }).require.php ?? '')
    expect(docVersion && aptVersion && composerPhp, 'docs, apt line and composer.json all state a PHP version').toBeTruthy()
    // docs and apt name a minor version (apt installs its latest patch); composer.json is exact
    const minorOf = (m: RegExpExecArray) => Number(m[1]) * 100 + Number(m[2])
    const composerFloor = Number(composerPhp![1]) * 10000 + Number(composerPhp![2]) * 100 + Number(composerPhp![3] ?? 0)
    const documentedMinor = Math.min(minorOf(docVersion!), minorOf(aptVersion!))
    const documented = composerFloor
    expect(Math.floor(composerFloor / 100), 'composer.json and the docs name the same minor version').toBe(documentedMinor)

    const lock = JSON.parse(read('legacy/composer.lock')) as { packages: { name: string; version: string; require?: Record<string, string> }[] }
    const tooNew = lock.packages
      .filter((p) => p.require?.php !== undefined && floor(p.require.php) > documented)
      .map((p) => `${p.name} ${p.version} requires php ${p.require?.php}`)
    expect(tooNew, 'runtime packages in composer.lock that the documented PHP version cannot install').toEqual([])
  })
})
