/**
 * Pull a function out of a real repo file at build time, so the snippets on
 * the page are always the code that is actually in the repo (no copy drift).
 * Starts at the first line matching `start`, ends when braces balance.
 */
export function block(source: string, start: RegExp, maxLines = 40): string {
  const lines = source.split('\n')
  const from = lines.findIndex((l) => start.test(l))
  if (from === -1) return `// snippet not found: ${start}`
  let depth = 0
  let seen = false
  const out: string[] = []
  for (let i = from; i < lines.length && out.length < maxLines; i++) {
    const line = lines[i] ?? ''
    out.push(line)
    for (const ch of line) {
      if (ch === '{') {
        depth++
        seen = true
      } else if (ch === '}') depth--
    }
    if (seen && depth <= 0) break
  }
  const indent = Math.min(...out.filter((l) => l.trim()).map((l) => l.match(/^\s*/)?.[0].length ?? 0))
  return out.map((l) => l.slice(indent)).join('\n')
}

/** Lines `from`..`to` (1-based, inclusive) of a file. */
export function lines(source: string, match: RegExp, count: number): string {
  const all = source.split('\n')
  const from = all.findIndex((l) => match.test(l))
  return from === -1 ? `// snippet not found: ${match}` : all.slice(from, from + count).join('\n')
}
