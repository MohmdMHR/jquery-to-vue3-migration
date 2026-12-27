#!/usr/bin/env node
/**
 * Fails when metrics/metrics.json was not measured on exactly the committed code and tests, or when it
 * records failing tests. Run in CI so stale numbers never reach the showcase (R5-07).
 * metrics.mjs records a fingerprint of every measured file before it runs; this recomputes it from HEAD.
 * Measuring and committing in one commit passes (R15-claims-01); measuring, then editing, then committing
 * both fails (R15-tool-04).
 *   node scripts/check-metrics-fresh.mjs        # check
 *   node scripts/check-metrics-fresh.mjs --dry  # print what it would check, exit 0
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { commitFingerprint } from './measured-inputs.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const m = JSON.parse(readFileSync(join(root, 'metrics/metrics.json'), 'utf8'))
const head = commitFingerprint(root)
const failed = (m.appTests?.failed ?? 0) + (m.uiTests?.failed ?? 0) + (m.phpTests?.failures ?? 0) + (m.e2eTests?.failed ?? 0)
const short = (h) => (h ? h.slice(0, 12) : 'none')
console.log(`check-metrics-fresh: measured inputs ${short(m.inputs)}, committed inputs ${short(head)} (measured ${m.measuredAt}), failures recorded ${failed}`)
if (process.argv.includes('--dry')) process.exit(0)
const problems = []
if (m.inputs !== head) problems.push('metrics/metrics.json was not measured on the committed code and tests: run node scripts/metrics.mjs and commit metrics/ with the code')
if (failed > 0) problems.push(`metrics/metrics.json records ${failed} failing test(s)`)
if (problems.length) {
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
