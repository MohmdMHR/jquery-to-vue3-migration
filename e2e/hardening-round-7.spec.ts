import { createServer, type Server } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, test } from '@playwright/test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'showcase/dist')

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

/**
 * Cloudflare Pages `_headers` semantics (https://developers.cloudflare.com/pages/configuration/headers/):
 * an unindented line is a URL pattern (`*` = splat), indented `Name: value` lines are headers;
 * the headers of EVERY matching rule apply to a response (same name: joined), `! Name` detaches.
 */
function parseHeaders(file: string): { pattern: RegExp; headers: [string, string][] }[] {
  const rules: { pattern: RegExp; headers: [string, string][] }[] = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) {
      const re = '^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'
      rules.push({ pattern: new RegExp(re), headers: [] })
    } else {
      const [name, ...rest] = line.trim().split(':')
      rules.at(-1)?.headers.push([name!.trim(), rest.join(':').trim()])
    }
  }
  return rules
}

/** Serves showcase/dist the way Cloudflare Pages does: static files + the `_headers` rules. */
function servePages(): Promise<{ server: Server; url: string }> {
  const rules = parseHeaders(join(dist, '_headers'))
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    let file = join(dist, path)
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!file.startsWith(dist) || !existsSync(file)) {
      res.writeHead(404).end()
      return
    }
    // Cloudflare semantics: a header set by several matching rules is joined with ", ";
    // "! Name" detaches the header set by earlier rules (both documented on the page linked above)
    for (const rule of rules) {
      if (!rule.pattern.test(path)) continue
      for (const [k, v] of rule.headers) {
        if (k.startsWith('!')) res.removeHeader(k.slice(1).trim())
        else {
          const prev = res.getHeader(k)
          res.setHeader(k, prev ? `${String(prev)}, ${v}` : v)
        }
      }
    }
    res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
    res.end(readFileSync(file))
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => {
    const a = server.address()
    ok({ server, url: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}` })
  }))
}

test.describe('hardening round 7 (E2E, built showcase)', () => {
  test.skip(!existsSync(join(dist, 'index.html')), 'build the showcase first: pnpm --filter @demo/showcase build')

  test('R7-01 README "open showcase/dist/index.html": opened from disk the showcase page is blank (module script blocked on file://)', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto(pathToFileURL(join(dist, 'index.html')).href)
    // the page's own hero heading must render; with the blocked bundle #app stays empty
    await expect(page.locator('#app h1'), `console errors: ${errors.join(' | ')}`).toBeVisible({ timeout: 5_000 })
  })

  test('R7-02 deployed with showcase/public/_headers, the Storybook canvas cannot render: X-Frame-Options DENY on /* blocks its own same-origin preview iframe', async ({ page }) => {
    test.skip(!existsSync(join(dist, 'storybook/iframe.html')), 'showcase build without Storybook')
    const { server, url } = await servePages()
    try {
      await page.goto(`${url}/storybook/?path=/docs/components-uibutton--docs`)
      const preview = page.frameLocator('iframe#storybook-preview-iframe')
      // Storybook renders every story/doc inside iframe.html; it must load and show the docs root
      await expect(preview.locator('#storybook-docs, #storybook-root').first()).toBeAttached({ timeout: 15_000 })
    } finally {
      server.close()
    }
  })
})

