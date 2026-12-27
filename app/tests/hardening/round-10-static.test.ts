import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('hardening round 10: static', () => {
  it('R10-02 docs/architecture.md "domain may import nothing outside shared/domain and Zod, enforced by ESLint no-restricted-imports": a RELATIVE import of the HTTP client or the window event bridge from domain code lints clean (only the "@/shared/api" alias is banned)', async () => {
    expect(read('docs/architecture.md')).toMatch(/\| domain \| nothing outside `shared\/domain` and Zod \| ESLint `no-restricted-imports`/)
    const eslint = new ESLint({ cwd: root })
    const probes: [string, string, string][] = [
      ['context domain → ../../../shared/api/http (fetch)', 'app/src/contexts/quoting/domain/r10-probe.ts', "import { createHttpClient } from '../../../shared/api/http'\nexport const client = createHttpClient()\n"],
      ['context domain → ../../../shared/bridge/event-bridge (window)', 'app/src/contexts/quoting/domain/r10-probe.ts', "import { emit } from '../../../shared/bridge/event-bridge'\nexport const ping = (): void => emit('profile:updated', { name: 'x' })\n"],
      ['shared/domain → ../api/http (fetch)', 'app/src/shared/domain/r10-probe.ts', "import { createHttpClient } from '../api/http'\nexport const client = createHttpClient()\n"],
    ]
    const clean: string[] = []
    for (const [label, file, code] of probes) {
      const [result] = await eslint.lintText(code, { filePath: join(root, file) })
      if ((result?.messages ?? []).filter((m) => m.severity === 2).length === 0) clean.push(label)
    }
    expect(clean, 'domain code importing an outer layer, yet lint is clean').toEqual([])
  })

  it('R10-06 docs/architecture.md gives "state shareable across islands" as the reason for Pinia, but mount.ts gives every island its own createPinia() (issue-map L-001 says the same): two islands never share a store', () => {
    const mount = read('app/src/islands/mount.ts')
    const perIsland = /export async function mountIsland[\s\S]*app\.use\(createPinia\(\)\)/.test(mount)
    expect(perIsland, 'precondition: one Pinia per island').toBe(true)
    expect(read('docs/architecture.md'), 'documented decision the code does not implement').not.toMatch(/state shareable across islands/)
  })
})
