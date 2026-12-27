import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatMoney } from '@/shared/domain/money'
import { rounds } from '../../../showcase/src/data/hardening'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('hardening round 3: static checks (showcase, docs, CI, Docker)', () => {
  it('R3-01 showcase: the "Made to fail, round after round" section renders an empty list although the hardening log has 3 rounds and 39 defects', () => {
    const log = read('docs/hardening-log.md')
    const logRounds = [...log.matchAll(/^\| (\d+)(?: \([^)]*\))? \| (\d+) \| fixed \|$/gm)].map((m) => ({ round: m[1], found: Number(m[2]) }))
    expect(logRounds.length).toBeGreaterThanOrEqual(3) // sanity: the log lists at least rounds 0-2 (more are added over time)
    // the page maps `rounds` into the <ol>; with [] the visitor sees a heading and nothing under it
    expect(rounds.length).toBe(logRounds.length)
    expect(rounds.reduce((a, r) => a + r.found, 0)).toBe(logRounds.reduce((a, r) => a + r.found, 0))
  })

  it('R3-07 CONTRIBUTING (the shared contract) says UiMoneyInput displays "1 234,50 MAD"; every formatter prints "1.234,50 MAD"', () => {
    const contract = read('CONTRIBUTING.md')
    const documented = /displays `([^`]+)` \(fr-MA/.exec(contract)?.[1]
    expect(documented).toBeDefined()
    expect(formatMoney(123450)).toBe(documented)
  })

  it('R3-08 Docker: the assets stage never copies legacy/resources/views, so Tailwind classes used only in Blade island views are missing from the image CSS', () => {
    const dockerfile = read('docker/Dockerfile')
    const assetsStage = dockerfile.slice(dockerfile.indexOf('AS assets'), dockerfile.indexOf('AS vendor'))
    const copiesViews = /COPY\s+legacy\/resources(\/views)?\s/.test(assetsStage) || /COPY\s+legacy\/?\s/.test(assetsStage)
    // classes the local build only gets by scanning the Blade views (Tailwind's automatic source detection)
    const views = ['legacy/resources/views/home.blade.php', ...readdirSync(join(root, 'legacy/resources/views/app')).map((f) => `legacy/resources/views/app/${f}`)]
    const classes = new Set(views.flatMap((f) => [...read(f).matchAll(/class="([^"]+)"/g)].flatMap((m) => (m[1] ?? '').split(/\s+/))).filter(Boolean))
    const scanned = (dir: string): string => readdirSync(join(root, dir), { withFileTypes: true, recursive: true })
      .filter((d) => d.isFile() && /\.(vue|ts|css)$/.test(d.name) && !/\.(test|stories)\.ts$/.test(d.name))
      .map((d) => readFileSync(join(d.parentPath, d.name), 'utf8')).join('\n')
    const source = scanned('app/src') + scanned('packages/ui/src')
    const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/:]/g, '\\$&')
    const onlyInViews = [...classes].filter((c) => !new RegExp(`(^|[\\s"'\`])${escape(c)}($|[\\s"'\`])`).test(source))
    expect(copiesViews || onlyInViews.length === 0, `missing from the Docker CSS: ${onlyInViews.join(', ')}`).toBe(true)
  })

  it('R3-10 showcase claims "CI blocks a merge without tests", but CI has no coverage threshold or any check that new code is tested', () => {
    // fix: the claim was reworded to what CI does ("fails when a test fails or coverage drops below its floor")
    // and floors were added; this guards both
    const page = read('showcase/src/App.vue')
    expect(page).not.toContain('CI blocks a merge without tests')
    expect(page).toContain('coverage drops below its floor')
    const ci = read('.github/workflows/ci.yml')
    const appVitest = read('app/vitest.config.ts')
    const enforces = /thresholds?\s*:/.test(appVitest) || /--coverage\.thresholds|--coverage\.(lines|branches|functions|statements)=/.test(ci)
    expect(enforces).toBe(true)
  })
})
