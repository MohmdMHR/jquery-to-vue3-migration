// Puts the live demo (standalone Vue app, in-memory data) and Storybook next to the page in dist/.
import { cpSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
// use the pnpm that runs this script (also when started via `npx pnpm@x`, where pnpm may not be on PATH)
const execPath = process.env.npm_execpath
// (pnpm 12 can be a native binary: run it directly; older pnpm is a JS file: run it with node)
const run = (args) => {
  const opts = { cwd: root, stdio: 'inherit' }
  if (execPath && /pnpm/.test(execPath)) {
    return /\.[cm]?js$/.test(execPath) ? execFileSync(process.execPath, [execPath, ...args], opts) : execFileSync(execPath, args, opts)
  }
  return execFileSync('pnpm', args, opts)
}
run(['--filter', '@demo/app', 'exec', 'vite', 'build', '--base', './', '--outDir', resolve(root, 'showcase/dist/demo'), '--emptyOutDir'])
// always rebuild: a stale Storybook would ship old component fixes (R4-05)
run(['--filter', '@demo/ui', 'build-storybook'])
cpSync(resolve(root, 'packages/ui/storybook-static'), resolve(root, 'showcase/dist/storybook'), { recursive: true })
console.log('showcase/dist: page + /demo + /storybook')
