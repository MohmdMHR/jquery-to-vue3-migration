import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

function vueFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? vueFiles(join(dir, e.name)) : e.name.endsWith('.vue') ? [join(dir, e.name)] : [],
  )
}

describe('hardening round 14: setups', () => {
  // R14-setup-01
  it('R14-setup-01 `pnpm --filter @demo/showcase build` (Cloudflare Pages, Vercel, CI) fails: static relative asset URLs in showcase templates are turned into imports by @vitejs/plugin-vue and resolved next to the .vue file, where the files do not exist (they live in showcase/public/)', () => {
    // @vitejs/plugin-vue default transformAssetUrls: video[src,poster], source[src], img[src], image[xlink:href,href], use[xlink:href,href]
    const assetAttr = /<(video|source|img|image|use)\b[^>]*?\s(src|poster|href|xlink:href)="(\.{1,2}\/[^"]+)"/g
    const unresolved: string[] = []
    for (const file of vueFiles('showcase/src')) {
      for (const m of read(file).matchAll(assetAttr)) {
        const target = resolve(dirname(join(root, file)), m[3])
        if (!existsSync(target)) unresolved.push(`${file}: <${m[1]} ${m[2]}="${m[3]}">`)
      }
    }
    expect(unresolved, 'each of these makes vite build fail with UNRESOLVED_IMPORT').toEqual([])
  })

  // R14-setup-02
  it('R14-setup-02 the documented `pnpm install` exits 1 with ERR_PNPM_IGNORED_BUILDS (pnpm 12 fails on unapproved build scripts): Cloudflare build command, vercel.json installCommand and CI `pnpm install --frozen-lockfile` all stop there', () => {
    // the two packages pnpm 12.14 reports for this lockfile (node_modules/.modules.yaml "ignoredBuilds")
    // @scarf/scarf left the lockfile with the mock API (R15-tool-05): only a package still locked needs a decision
    const lock = read('pnpm-lock.yaml')
    const needsDecision = ['esbuild', '@scarf/scarf'].filter((name) => lock.includes(`${name}@`))
    const ws = read('pnpm-workspace.yaml')
    const strictOff = /^strictDepBuilds:\s*false/m.test(ws)
    const undecided = strictOff ? [] : needsDecision.filter((name) => !new RegExp(`^\\s+['"]?${name.replace('/', '\\/')}['"]?\\s*:\\s*(true|false)`, 'm').test(ws))
    expect(undecided, 'allowBuilds in pnpm-workspace.yaml must approve or deny each of these').toEqual([])
  })
})
