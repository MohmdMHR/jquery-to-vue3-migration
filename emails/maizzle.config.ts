import { defineConfig } from '@maizzle/framework'

// Build straight into the Laravel app as Blade views: the Mailable renders them with real data.
export default defineConfig({
  content: ['emails/**/*.vue'],
  output: {
    path: '../legacy/resources/views/emails',
    extension: 'blade.php',
  },
})
