import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('round 15: tooling', () => {
  // R15-tool-01
  it('R15-tool-01 metrics.mjs records a crashed suite as "0 failed": an E2E run whose webServer never starts writes e2e.json with expected=0, unexpected=0 and errors=[…]; a Vitest file that throws on import gives numFailedTests=0, numFailedTestSuites=1. README then says "all passing" and check-metrics-fresh passes', () => {
    const src = read('scripts/metrics.mjs')
    // Vitest: a file that cannot load is only visible in numFailedTestSuites (or success === false)
    expect(src).toMatch(/numFailedTestSuites|\.success\b|crashedFiles/) // R16-data-03 counts crashed files directly
    // Playwright: global errors (webServer, config, globalSetup) are only in e2e.errors
    expect(src).toMatch(/e2e\.errors/)
    // and a stale test-results/e2e.json from an earlier run must not be read when Playwright writes none
    expect(src).toMatch(/rmSync\([^)]*e2e\.json/)
  })

  // R15-tool-02
  it('R15-tool-02 snapshots.mjs has none of the exit cleanup R14-extras-10 gave record-rollback.mjs: a failing step leaves php artisan serve on port 8030 and legacy/database/snapshots.sqlite behind', () => {
    expect(read('scripts/snapshots.mjs')).toMatch(/process\.on\(\s*'exit'/)
  })

  // R15-tool-03
  it('R15-tool-03 record-rollback.mjs: when ffmpeg is missing or fails, the old rollback.mp4 and poster stay; RollbackVideo.vue lists the MP4 first, so browsers keep playing the previous recording', () => {
    const video = read('showcase/src/components/RollbackVideo.vue')
    expect(video.indexOf('rollback.mp4')).toBeLessThan(video.indexOf('rollback.webm'))
    const src = read('scripts/record-rollback.mjs')
    const catchBlock = src.slice(src.indexOf('} catch {', src.indexOf("execFileSync('ffmpeg'")), src.lastIndexOf('console.log'))
    expect(catchBlock).toMatch(/rmSync\([^)]*rollback\.mp4/)
  })
})
