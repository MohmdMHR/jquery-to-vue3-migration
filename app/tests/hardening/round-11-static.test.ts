import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('hardening round 11: static', () => {
  it('R11-03 docs/architecture.md "domain: nothing outside shared/domain and Zod, enforced by ESLint": domain code importing the island composition root (createApp, Pinia, every HTTP gateway) or the standalone SPA lints clean; the ban is a deny-list of a few layer names', async () => {
    expect(read('docs/architecture.md')).toMatch(/\| domain \| nothing outside `shared\/domain` and Zod \| ESLint `no-restricted-imports`/)
    const eslint = new ESLint({ cwd: root })
    const probes: [string, string][] = [
      ['@/islands/mount (Vue createApp + HTTP gateways)', "import { mountIsland } from '@/islands/mount'\nexport const m = mountIsland\n"],
      ['../../../islands/mount (relative)', "import { mountIsland } from '../../../islands/mount'\nexport const m = mountIsland\n"],
      ['@/standalone/demo-gateways', "import { createDemoGateways } from '@/standalone/demo-gateways'\nexport const g = createDemoGateways\n"],
    ]
    const clean: string[] = []
    for (const [label, code] of probes) {
      const [result] = await eslint.lintText(code, { filePath: join(root, 'app/src/contexts/quoting/domain/r11-probe.ts') })
      if ((result?.messages ?? []).filter((m) => m.severity === 2).length === 0) clean.push(label)
    }
    expect(clean, 'domain code importing an outer layer, yet lint is clean').toEqual([])
  })
})
