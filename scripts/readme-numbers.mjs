#!/usr/bin/env node
/**
 * Fills the numbers in README.md from metrics/metrics.json and docs/hardening-log.md,
 * so the front page can never quote stale figures. Run by scripts/metrics.mjs at the end.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const m = JSON.parse(readFileSync(join(root, 'metrics/metrics.json'), 'utf8'))
const log = readFileSync(join(root, 'docs/hardening-log.md'), 'utf8')
// money fixture counts are read, never typed (R17-claims-06)
const money = JSON.parse(readFileSync(join(root, 'contracts/fixtures/quote-totals.json'), 'utf8'))

const rounds = [...log.matchAll(/^\| (\d+)(?: \([^)]*\))? \| (\d+) \| fixed \|$/gm)].map((r) => ({ round: Number(r[1]), found: Number(r[2]) }))
const reviewerRounds = rounds.filter((r) => r.round > 0).length
const defects = rounds.reduce((a, r) => a + r.found, 0)
const ownPass = rounds.find((r) => r.round === 0)?.found ?? 0
const reviewerDefects = defects - ownPass
const fixed = (m.issues.byStatus.Fixed ?? 0) + (m.issues.byStatus['Fixed (migrated pages)'] ?? 0)
const lh = m.lighthouse?.find((l) => l.system === 'Sales quoting')
const failed = m.appTests.failed + m.uiTests.failed + m.phpTests.failures + (m.e2eTests?.failed ?? 0)

const result = [
  `- **${fixed} of ${m.issues.catalogued}** known problems in the old code fixed, each proved by a test. Left open on purpose: ${m.issues.open.join(', ') || 'none'}, the login page. Staff and customers all sign in through it, so it moves last: weeks 13–14 of the plan, after the portal and onboarding have run two quiet weeks on Vue ([plan](docs/migration-playbook.md))`,
  `- **${reviewerRounds} rounds of attack** by fresh AI reviewer agents that had not written the code. They found ${reviewerDefects} defects and my own first pass found ${ownPass}. All ${defects} are fixed, and each one is now a test in CI`,
  `- **${m.totalTests} automated tests**${failed === 0 ? ', all passing' : ` (${failed} failing)`}. The money rules are checked against the same ${money.valid.length} hand-computed totals and ${money.invalid.length} must-reject cases in TypeScript and in PHP. CI also runs the API suite on MySQL`,
  lh ? `- **Accessibility ${lh.legacy.accessibility} → ${lh.migrated.accessibility}** on the quote builder (Lighthouse); every new screen passes automated WCAG 2.2 AA checks` : null,
  `- **${m.hygiene.htmlInjection.legacy} → ${m.hygiene.htmlInjection.migrated}** places where the code writes raw HTML into the page (\`.html()\`, \`innerHTML\`, \`{!! !!}\`; old code → new code). Only the old code can put user text there`,
].filter(Boolean).join('\n')

const hardening = `After my own first pass (${ownPass} defects), ${reviewerRounds} rounds of fresh AI reviewer agents that had not written the code attacked it and found **${reviewerDefects} more** (wrong money, data exposure, duplicates, race conditions, database-specific crashes, broken setups…). Each became a failing test before it was fixed: [hardening log](docs/hardening-log.md).`

let readme = readFileSync(join(root, 'README.md'), 'utf8')
const fill = (name, body) => {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`)
  if (!re.test(readme)) throw new Error(`README.md has no ${name} block`)
  readme = readme.replace(re, `$1\n${body}\n$2`)
}
fill('result', result)
fill('hardening', hardening)
writeFileSync(join(root, 'README.md'), readme)
console.log(`[readme] ${m.totalTests} tests, ${defects} defects in ${reviewerRounds} rounds, ${fixed}/${m.issues.catalogued} fixed`)
