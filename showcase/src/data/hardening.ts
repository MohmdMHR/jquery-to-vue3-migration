import log from '@repo/docs/hardening-log.md?raw'

/** Rounds read from docs/hardening-log.md at build time, so the page can never drift from the log (R3-01). */
export interface Round {
  round: string
  found: number
  summary: string
}

export const rounds: Round[] = [...log.matchAll(/^\| (\d+)(?: \(([^)]*)\))? \| (\d+) \| ([^|]+) \|$/gm)].map((m) => ({
  round: m[2] ? `Round ${m[1]} (${m[2]})` : `Round ${m[1]}`,
  found: Number(m[3]),
  summary: m[4]?.trim() === 'fixed' ? 'all fixed, each guarded by its test' : (m[4]?.trim() ?? ''),
}))

export const totalFound = rounds.reduce((a, r) => a + r.found, 0)
export const ownPass = rounds.find((r) => r.round.startsWith('Round 0'))?.found ?? 0
export const reviewRounds = rounds.filter((r) => !r.round.startsWith('Round 0')).length
