/**
 * The files whose content the metrics depend on, and a fingerprint of them. metrics.mjs records the
 * fingerprint of the working tree it measured; check-metrics-fresh.mjs recomputes it from HEAD's tree.
 * Same git blob hashes on both sides, so "measured, then edited, then committed together" is caught
 * (R15-tool-04) and "measured and committed together" passes (R15-claims-01).
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readlinkSync } from 'node:fs'
import { join } from 'node:path'

// everything metrics.mjs measures or counts (R6-04), plus configs that change what is measured (R7-05)
export const MEASURED_PATHS = ['app/tests', 'app/src', 'packages/ui/src', 'legacy/tests', 'legacy/app', 'legacy/routes', 'legacy/config', 'legacy/database', 'legacy/resources', 'legacy/public/legacy-assets', 'legacy/ISSUES.md', 'contracts', 'docs/issue-map.md', 'docs/hardening-log.md', 'e2e', 'scripts/metrics.mjs',
  'app/vitest.config.ts', 'app/vite.config.ts', 'packages/ui/vitest.config.ts', 'legacy/vite.config.js', 'legacy/bootstrap', 'legacy/phpunit.xml', 'playwright.config.ts', 'package.json', 'pnpm-lock.yaml', 'legacy/composer.json', 'legacy/composer.lock']

const git = (root, args, input) => execFileSync('git', args, { cwd: root, encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024 })
const digest = (lines) => createHash('sha256').update(lines.sort().join('\n')).digest('hex')

/** Fingerprint of the working tree: tracked and untracked (not ignored) files under the measured paths. */
export function workingTreeFingerprint(root) {
  // -z: raw paths, never git's quoted form for non-ASCII names (R16-data-02)
  const files = git(root, ['ls-files', '-z', '-co', '--exclude-standard', '--', ...MEASURED_PATHS]).split('\0').filter(Boolean)
  // a deleted tracked file is not in the tree; a symlink is hashed as its link text, like git stores it (R17-data-02)
  const lines = []
  for (const f of files) {
    const abs = join(root, f)
    let st
    try { st = lstatSync(abs) } catch { continue }
    const hash = st.isSymbolicLink()
      ? git(root, ['hash-object', '--stdin'], readlinkSync(abs)).trim()
      : git(root, ['hash-object', '--', f]).trim() // one path per call: names with newlines or tabs stay intact (R17-data-03)
    lines.push(`${f} ${hash}`)
  }
  return digest(lines)
}

/** Fingerprint of a commit's tree under the same paths. */
export function commitFingerprint(root, rev = 'HEAD') {
  const entries = git(root, ['ls-tree', '-r', '-z', rev, '--', ...MEASURED_PATHS]).split('\0').filter(Boolean)
  return digest(entries.map((e) => {
    const tab = e.indexOf('\t') // split at the first tab only: a tab inside the name stays in the name (R17-data-03)
    return `${e.slice(tab + 1)} ${e.slice(0, tab).split(' ')[2]}`
  }))
}
