import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Used by Storybook. Apps consume the library from source through their own Vite config.
export default defineConfig({
  plugins: [vue(), tailwindcss()],
})
