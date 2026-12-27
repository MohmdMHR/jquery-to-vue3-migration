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

describe('hardening log: every defect is guarded by a test', () => {
  // R17-claims-01
  it('R17-claims-01 every defect in the hardening log has a test that names it (permanent guard behind "each one is now a test in CI")', () => {
    const log = read('docs/hardening-log.md')
    // every defect id in a table row, expanding grouped ids like "R16-claims-03/04/05"
    const ids = [...log.matchAll(/^\| (R\d+-(?:[a-z]+-)?\d+(?:\/\d+)*(?:, R\d+-(?:[a-z]+-)?\d+(?:\/\d+)*)*) \|/gm)].flatMap((m) =>
      m[1]!.split(', ').flatMap((group) => {
        const [first, ...rest] = group.split('/')
        const prefix = first!.replace(/\d+$/, '')
        return [first!, ...rest.map((n) => prefix + n)]
      }),
    )
    const testSrc = [
      ...files('app/tests', /\.test\.ts$/).filter((f) => !f.endsWith('defects-have-tests.test.ts')),
      ...files('app/src', /\.test\.ts$/),
      ...files('packages/ui/src', /\.test\.ts$/),
      ...files('legacy/tests', /\.php$/),
      ...files('e2e', /\.ts$/),
    ]
      .map(read)
      .join('\n')
      .toUpperCase()
      .replace(/_/g, '-')
    const duplicates = new Set(['R16-claims-08']) // the log says it is the same defect as R16-ux-01, which has a test
    const untested = ids.filter((id) => !duplicates.has(id) && !testSrc.includes(id.toUpperCase()))
    expect(untested).toEqual([])
  })
})
