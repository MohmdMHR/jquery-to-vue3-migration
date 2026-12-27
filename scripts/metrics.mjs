#!/usr/bin/env node
/**
 * Measures the numbers quoted in the README and the showcase. Nothing here is
 * typed in by hand: every value comes from a tool run on this machine.
 *
 *   node scripts/metrics.mjs            # everything (needs PHP, Chrome)
 *   node scripts/metrics.mjs --no-e2e   # skip the Playwright suite
 *
 * Output: metrics/metrics.json (read by the showcase page) and metrics/README.md.
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { XMLParser } from 'fast-xml-parser'
import { workingTreeFingerprint } from './measured-inputs.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const raw = join(root, 'metrics/raw')
const args = new Set(process.argv.slice(2))
rmSync(raw, { recursive: true, force: true })
mkdirSync(raw, { recursive: true })

const run = (cmd, argv, opts = {}) => execFileSync(cmd, argv, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...opts })
const log = (...m) => console.log('[metrics]', ...m)
// fingerprint of exactly what is measured, taken before the run: check-metrics-fresh compares it with the commit (R15-tool-04)
const metrics = { measuredAt: new Date().toISOString(), inputs: workingTreeFingerprint(root), machine: `${process.platform} ${process.arch}, node ${process.version}` }

// ---------------------------------------------------------------- tests + coverage
function vitest(pkgDir, name, coverage = false) {
  const out = join(raw, `${name}.json`)
  const argv = ['vitest', 'run', '--reporter=json', `--outputFile=${out}`]
  if (coverage) argv.push('--coverage', '--coverage.reporter=json-summary', `--coverage.reportsDirectory=${join(raw, `${name}-coverage`)}`)
  rmSync(out, { force: true }) // a run that writes nothing must not reuse the last report (R16-data-04)
  // a non-zero exit is a failure even when the JSON says success (e.g. an unhandled rejection, R17-data-04)
  let exitFailed = 0
  try {
    run('npx', argv, { cwd: join(root, pkgDir) })
  } catch (e) {
    exitFailed = 1
    log(`${name} vitest exited non-zero`, e.stderr?.slice(-500))
  }
  const r = JSON.parse(readFileSync(out, 'utf8'))
  // a file that crashes on import has 0 failed tests but 1 failed suite: count it, never publish it as passing (R15-tool-01)
  // files that crashed without a failing test (import error); not every describe around a failing test (R16-data-03)
  const crashedFiles = r.testResults.filter((f) => f.status === 'failed' && !f.assertionResults.some((a) => a.status === 'failed')).length
  const reported = r.numFailedTests + crashedFiles
  // files = test files, not every describe() (R17-data-05)
  return { tests: r.numTotalTests, passed: r.numPassedTests, failed: reported > 0 ? reported : exitFailed, files: r.testResults.length }
}

log('app unit/property/characterisation tests')
metrics.appTests = vitest('app', 'app', true)
const cov = JSON.parse(readFileSync(join(raw, 'app-coverage/coverage-summary.json'), 'utf8')).total
metrics.appCoverage = Object.fromEntries(['lines', 'statements', 'functions', 'branches'].map((k) => [k, cov[k].pct]))
const appReport = JSON.parse(readFileSync(join(raw, 'app.json'), 'utf8'))
const countIn = (frag) => appReport.testResults.filter((f) => f.name.includes(frag)).reduce((a, f) => a + f.assertionResults.length, 0)
metrics.appTests.characterisation = countIn('characterisation')
metrics.appTests.domain = countIn('/domain/')

log('ui component tests')
metrics.uiTests = vitest('packages/ui', 'ui')

log('php tests')
const junit = join(raw, 'phpunit.xml')
rmSync(junit, { force: true }) // same: no stale PHP report (R16-data-04)
try {
  run('php', ['artisan', 'test', `--log-junit=${junit}`], { cwd: join(root, 'legacy') })
} catch (e) {
  log('phpunit exited non-zero', e.stdout?.slice(-500))
}
const suite = new XMLParser({ ignoreAttributes: false }).parse(readFileSync(junit, 'utf8')).testsuites.testsuite
metrics.phpTests = { tests: Number(suite['@_tests']), failures: Number(suite['@_failures']) + Number(suite['@_errors']), assertions: Number(suite['@_assertions']) }

// build the islands first: E2E and page weight must test the current code, not a stale bundle
run('pnpm', ['--filter', '@demo/legacy', 'build'])

if (!args.has('--no-e2e')) {
  log('playwright e2e + axe (this takes a minute)')
  // never publish the previous run's numbers if Playwright writes nothing this time (R15-tool-01)
  rmSync(join(root, 'test-results/e2e.json'), { force: true })
  try {
    run('npx', ['playwright', 'test'], { env: { ...process.env, PW_CHANNEL: process.env.PW_CHANNEL ?? 'chrome' } })
  } catch (e) {
    log('playwright exited non-zero', e.stdout?.slice(-800))
  }
  const e2e = JSON.parse(readFileSync(join(root, 'test-results/e2e.json'), 'utf8'))
  const e2eTotal = e2e.stats.expected + e2e.stats.unexpected + e2e.stats.flaky
  // a run that never started (webServer down) has 0 tests and an error: that is a failure, not "0 failed" (R15-tool-01)
  const e2eErrors = (e2e.errors?.length ?? 0) + (e2eTotal === 0 ? 1 : 0)
  metrics.e2eTests = { tests: e2eTotal, passed: e2e.stats.expected, failed: e2e.stats.unexpected + e2eErrors, flaky: e2e.stats.flaky }
  const titles = []
  const walk = (s) => {
    for (const sp of s.specs ?? []) titles.push(sp.title)
    for (const c of s.suites ?? []) walk(c)
  }
  e2e.suites.forEach(walk)
  // count the scans themselves (one accessibility test can scan several pages or steps)
  metrics.e2eTests.axeScans = readdirSync(join(root, 'e2e')).filter((f) => f.endsWith('.spec.ts')).reduce((n, f) => n + (readFileSync(join(root, 'e2e', f), 'utf8').match(/await expectNoA11yViolations\(/g) ?? []).length, 0)
}

metrics.totalTests = metrics.appTests.tests + metrics.uiTests.tests + metrics.phpTests.tests + (metrics.e2eTests?.tests ?? 0)

// ---------------------------------------------------------------- page weight + Lighthouse
log('page weight and Lighthouse against php artisan serve')
const PORT = 8020
const db = join(root, 'legacy/database/metrics.sqlite')
writeFileSync(db, '')
const env = { ...process.env, APP_ENV: 'local', APP_DEBUG: 'false', APP_URL: `http://127.0.0.1:${PORT}`, SANCTUM_STATEFUL_DOMAINS: `127.0.0.1:${PORT}`, DB_CONNECTION: 'sqlite', DB_DATABASE: db, SESSION_DRIVER: 'file', CACHE_STORE: 'array' }
run('php', ['artisan', 'migrate:fresh', '--seed', '--force'], { cwd: join(root, 'legacy'), env })
const server = spawn('php', ['artisan', 'serve', `--port=${PORT}`], { cwd: join(root, 'legacy'), env, stdio: 'ignore' })
const base = `http://127.0.0.1:${PORT}`
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(`${base}/up`)).ok) break
  } catch {
    /* not up yet */
  }
  await new Promise((r) => setTimeout(r, 200))
}

let staffCookie = ''
const pairs = [
  { system: 'Sales quoting', legacy: '/legacy/quotes/create', migrated: '/quotes/create' },
  { system: 'Quote list', legacy: '/legacy/quotes', migrated: '/quotes' },
  { system: 'Customer portal', legacy: '/legacy/portal', migrated: '/portal', login: true },
  { system: 'Onboarding', legacy: '/legacy/onboarding', migrated: '/onboarding' },
]

try {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' })
  // quoting pages need a staff session, the portal a customer session
  async function signedIn(who) {
    const ctx = await browser.newContext()
    const p = await ctx.newPage()
    await p.goto(`${base}/legacy/login`)
    await p.locator('input[name="email"]').fill(`${who}@example.test`)
    await p.locator('input[name="password"]').fill('password')
    await Promise.all([p.waitForLoadState('networkidle'), p.locator('form button, form input[type="submit"]').first().click()])
    return p
  }
  const staffPage = await signedIn('staff')
  const portalPage = await signedIn('portal')
  let page = staffPage

  async function weigh(path) {
    const assets = new Map()
    const onResponse = async (res) => {
      const type = res.request().resourceType()
      if (type !== 'script' && type !== 'stylesheet') return
      try {
        const body = await res.body()
        assets.set(res.url(), { type, raw: body.length, gzip: gzipSync(body, { level: 9 }).length })
      } catch {
        /* redirected or aborted */
      }
    }
    page.on('response', onResponse)
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    page.off('response', onResponse)
    const inline = await page.evaluate(() => [...document.querySelectorAll('script:not([src])')].reduce((a, s) => a + s.textContent.length, 0))
    const list = [...assets.values()]
    const sum = (k, t) => list.filter((a) => !t || a.type === t).reduce((x, a) => x + a[k], 0)
    return { requests: list.length, jsGzip: sum('gzip', 'script'), cssGzip: sum('gzip', 'stylesheet'), totalGzip: sum('gzip'), totalRaw: sum('raw'), inlineScriptChars: inline }
  }

  metrics.pages = []
  for (const p of pairs) {
    page = p.login ? portalPage : staffPage
    metrics.pages.push({ system: p.system, legacy: { path: p.legacy, ...(await weigh(p.legacy)) }, migrated: { path: p.migrated, ...(await weigh(p.migrated)) } })
  }
  staffCookie = (await staffPage.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ')
  await browser.close()
} catch (e) {
  log('page weight failed:', e.message)
}

try {
  const lighthouse = (await import('lighthouse')).default
  const { launch } = await import('chrome-launcher')
  const chrome = await launch({ chromeFlags: ['--headless=new'], chromePath: process.env.CHROME_PATH ?? (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined) })
  metrics.lighthouse = []
  for (const p of pairs.filter((x) => !x.login)) {
    const row = { system: p.system }
    for (const side of ['legacy', 'migrated']) {
      // median of 3 runs, desktop preset, local machine
      const runs = []
      for (let i = 0; i < 3; i++) {
        const r = await lighthouse(base + p[side], { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices'], formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'simulate', extraHeaders: staffCookie ? { Cookie: staffCookie } : undefined })
        if (r.lhr.finalDisplayedUrl.includes('/login')) throw new Error(`Lighthouse was redirected to login on ${p[side]}`)
        const c = r.lhr.categories
        runs.push({ performance: Math.round(c.performance.score * 100), accessibility: Math.round(c.accessibility.score * 100), bestPractices: Math.round(c['best-practices'].score * 100), lcpMs: Math.round(r.lhr.audits['largest-contentful-paint'].numericValue), tbtMs: Math.round(r.lhr.audits['total-blocking-time'].numericValue) })
      }
      runs.sort((a, b) => a.performance - b.performance)
      row[side] = runs[1]
    }
    metrics.lighthouse.push(row)
  }
  await chrome.kill()
} catch (e) {
  log('lighthouse failed:', e.message)
}
server.kill()
rmSync(db, { force: true })

// ---------------------------------------------------------------- duplication + hygiene
log('duplication (jscpd)')
function jscpd(name, paths, ignore) {
  const out = join(raw, `jscpd-${name}`)
  try {
    run('npx', ['jscpd', ...paths, '--min-lines', '3', '--min-tokens', '25', '--reporters', 'json', '--output', out, '--silent', ...(ignore ? ['--ignore', ignore] : [])])
  } catch {
    /* jscpd exits 1 when it finds clones */
  }
  const s = JSON.parse(readFileSync(join(out, 'jscpd-report.json'), 'utf8')).statistics.total
  return { lines: s.lines, duplicatedLines: s.duplicatedLines, percentage: Number(s.percentage.toFixed(2)), clones: s.clones }
}
metrics.duplication = {
  legacy: jscpd('legacy', ['legacy/public/legacy-assets/js', 'legacy/resources/views/legacy'], '**/vendor/**'),
  migrated: jscpd('migrated', ['app/src', 'packages/ui/src'], '**/*.test.ts,**/*.stories.ts,**/schema.d.ts'),
}

function files(dir, re, skip = /node_modules|\.test\.|\.stories\.|schema\.d\.ts/) {
  const out = []
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (skip.test(p)) continue
    if (statSync(p).isDirectory()) out.push(...files(p, re, skip))
    else if (re.test(f)) out.push(p)
  }
  return out
}
const grepCount = (list, re) => list.reduce((a, f) => a + (readFileSync(f, 'utf8').match(re) ?? []).length, 0)
const newSrc = [...files(join(root, 'app/src'), /\.(ts|vue|css)$/), ...files(join(root, 'packages/ui/src'), /\.(ts|vue|css)$/)]
const legacySrc = [...files(join(root, 'legacy/public/legacy-assets'), /\.(js|css)$/, /vendor/), ...files(join(root, 'legacy/resources/views/legacy'), /\.php$/)]
metrics.hygiene = {
  important: { legacy: grepCount(legacySrc, /!important/g), migrated: grepCount(newSrc, /!important/g) },
  inlineHandlers: { legacy: grepCount(legacySrc, /\son[a-z]+=["']/g), migrated: grepCount(newSrc, /\son[a-z]+=["']/g) },
  htmlInjection: { legacy: grepCount(legacySrc, /\.html\(|innerHTML|\{!!/g), migrated: grepCount(newSrc, /v-html|innerHTML/g) },
  windowGlobals: { legacy: grepCount(legacySrc, /window\.[A-Z_]{3,}\s*=/g), migrated: grepCount(newSrc, /window\.[A-Z_]{3,}\s*=/g) },
}

// ---------------------------------------------------------------- planted issues
const issueIds = [...readFileSync(join(root, 'legacy/ISSUES.md'), 'utf8').matchAll(/^\| (L-\d{3}) \|/gm)].map((m) => m[1])
const mapRows = [...readFileSync(join(root, 'docs/issue-map.md'), 'utf8').matchAll(/^\| (L-\d{3}) \|.*\| ([^|]+) \|$/gm)].map((m) => ({ id: m[1], status: m[2].trim().replace(/\*/g, '') }))
const byStatus = mapRows.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {})
metrics.issues = { catalogued: new Set(issueIds).size, mapped: mapRows.length, unmapped: [...new Set(issueIds)].filter((id) => !mapRows.some((r) => r.id === id)), byStatus, open: mapRows.filter((r) => r.status === 'Open').map((r) => r.id) }

// ---------------------------------------------------------------- write
mkdirSync(join(root, 'metrics'), { recursive: true })
writeFileSync(join(root, 'metrics/metrics.json'), JSON.stringify(metrics, null, 2) + '\n')

const kb = (n) => (n / 1024).toFixed(1) + ' KB'
const md = [
  '# Measured metrics',
  '',
  `Generated by \`node scripts/metrics.mjs\` on ${metrics.measuredAt} (${metrics.machine}). Raw tool output is regenerated in \`metrics/raw/\` (git-ignored). Nothing here is estimated.`,
  '',
  '## Tests',
  '',
  '| Suite | Tests | Failed |',
  '|---|---|---|',
  `| App: domain, application, characterisation, property (Vitest) | ${metrics.appTests.tests} | ${metrics.appTests.failed} |`,
  `| UI library: components + axe (Vitest) | ${metrics.uiTests.tests} | ${metrics.uiTests.failed} |`,
  `| Laravel: shared fixtures, API, cutover, mail (PHPUnit) | ${metrics.phpTests.tests} | ${metrics.phpTests.failures} |`,
  metrics.e2eTests ? `| E2E + axe WCAG 2.2 AA (Playwright) | ${metrics.e2eTests.tests} | ${metrics.e2eTests.failed} |` : '| E2E | not run | |',
  `| **Total** | **${metrics.totalTests}** | |`,
  '',
  `App coverage (Vitest, v8): lines ${metrics.appCoverage.lines}%, branches ${metrics.appCoverage.branches}%, functions ${metrics.appCoverage.functions}%. Characterisation tests: ${metrics.appTests.characterisation}.`,
  '',
  '## Page weight (JS + CSS actually loaded in Chrome, gzip -9)',
  '',
  '| System | Legacy | Migrated | Requests (legacy → migrated) |',
  '|---|---|---|---|',
  ...(metrics.pages ?? []).map((p) => `| ${p.system} | ${kb(p.legacy.totalGzip)} | ${kb(p.migrated.totalGzip)} | ${p.legacy.requests} → ${p.migrated.requests} |`),
  '',
  '## Lighthouse (desktop, simulated throttling, median of 3, local)',
  '',
  '| Page | Perf legacy → new | A11y legacy → new | Best practices legacy → new |',
  '|---|---|---|---|',
  ...(metrics.lighthouse ?? []).map((l) => `| ${l.system} | ${l.legacy.performance} → ${l.migrated.performance} | ${l.legacy.accessibility} → ${l.migrated.accessibility} | ${l.legacy.bestPractices} → ${l.migrated.bestPractices} |`),
  '',
  '## Code hygiene (counts in source)',
  '',
  '| Check | Legacy | Migrated |',
  '|---|---|---|',
  `| Duplicated lines (jscpd, ≥3 lines / 25 tokens) | ${metrics.duplication.legacy.percentage}% (${metrics.duplication.legacy.duplicatedLines} lines) | ${metrics.duplication.migrated.percentage}% (${metrics.duplication.migrated.duplicatedLines} lines) |`,
  `| \`!important\` | ${metrics.hygiene.important.legacy} | ${metrics.hygiene.important.migrated} |`,
  `| Inline \`on*=\` handlers | ${metrics.hygiene.inlineHandlers.legacy} | ${metrics.hygiene.inlineHandlers.migrated} |`,
  `| Places the code writes raw HTML into the page (\`.html()\`, \`innerHTML\`, \`{!!\`, \`v-html\`) | ${metrics.hygiene.htmlInjection.legacy} | ${metrics.hygiene.htmlInjection.migrated} |`,
  `| \`window.GLOBAL =\` assignments | ${metrics.hygiene.windowGlobals.legacy} | ${metrics.hygiene.windowGlobals.migrated} |`,
  '',
  '## Planted issues',
  '',
  `${metrics.issues.catalogued} catalogued, ${metrics.issues.mapped} mapped. ${Object.entries(metrics.issues.byStatus).map(([k, v]) => `${k}: ${v}`).join(', ')}. Open: ${metrics.issues.open.join(', ') || 'none'}.`,
  '',
]
writeFileSync(join(root, 'metrics/README.md'), md.join('\n'))
log('wrote', relative(root, join(root, 'metrics/metrics.json')))
// keep the README numbers in step with what was just measured
execFileSync(process.execPath, [join(root, 'scripts/readme-numbers.mjs')], { cwd: root, stdio: 'inherit' })
const failed = metrics.appTests.failed + metrics.uiTests.failed + metrics.phpTests.failures + (metrics.e2eTests?.failed ?? 0)
if (failed > 0) {
  // numbers are still written (they are true), but the run must not look green
  console.error(`[metrics] ${failed} failing test(s): fix them before quoting these numbers`)
  process.exitCode = 1
}
