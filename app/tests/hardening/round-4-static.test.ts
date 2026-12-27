import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('hardening round 4: static checks (docs, deploy scripts)', () => {
  it('R4-04 docs LAMP: the apt line never installs bcmath, but composer.json requires ext-bcmath, so `composer install --no-dev` stops with "ext-bcmath is missing"', () => {
    const composer = JSON.parse(read('legacy/composer.json')) as { require: Record<string, string> }
    expect(composer.require['ext-bcmath']).toBeDefined() // sanity: the platform requirement is real (R2-P6)
    const setup = read('docs/local-setup.md')
    const lamp = setup.slice(setup.indexOf('## Option C: LAMP'), setup.indexOf('## Option D'))
    const apt = /sudo apt install[^\n]*/.exec(lamp)?.[0] ?? ''
    expect(apt).toMatch(/php\d\.\d/) // sanity: this is the PHP install line (version-agnostic since R13-01)
    // phpX.Y-{...} brace list or a separate phpX.Y-bcmath package
    expect(/php\d\.\d-bcmath|php\d\.\d-\{[^}]*\bbcmath\b[^}]*\}/.test(apt), `apt line: ${apt}`).toBe(true)
    // the shared requirements line should name it too, for Option B on distro PHP
    const reqs = setup.split('\n').find((l) => l.startsWith('Requirements for every option')) ?? ''
    expect(reqs).toContain('bcmath')
  })

  it('R4-05 deploy: re-running the showcase build (deploy.md Option A "to publish an update") reuses any old packages/ui/storybook-static, so a stale Storybook is published', () => {
    const deploy = read('docs/deploy.md')
    expect(deploy).toContain('Re-run the build and deploy commands to publish an update')
    const script = read('showcase/scripts/bundle-extras.mjs')
    // building Storybook only when storybook-static/index.html is missing = never rebuilding it on a dev machine
    const skipsWhenPresent = /if\s*\(\s*!\s*existsSync\([^)]*storybook-static[^)]*\)+\s*\)\s*run\(\s*\[[^\]]*build-storybook/.test(script)
    expect(skipsWhenPresent).toBe(false)
  })
})
