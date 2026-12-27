import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

/**
 * Opening dist/index.html straight from disk must work (R7-01): Chrome blocks module scripts and
 * crossorigin stylesheets on file://. The page has no code splitting, so it ships as one classic script.
 */
function classicScript(): Plugin {
  return {
    name: 'classic-script',
    apply: 'build',
    transformIndexHtml: (html) => html.replace(/<script type="module" crossorigin/g, '<script defer').replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
  }
}

// Static site; relative base so it works from any folder, sub-path or file://.
export default defineConfig({
  base: './',
  plugins: [vue(), tailwindcss(), classicScript()],
  build: { rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } } },
  resolve: { alias: { '@repo': fileURLToPath(new URL('..', import.meta.url)) } },
  server: { fs: { allow: ['..'] } },
})
