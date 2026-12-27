import type { StorybookConfig } from '@storybook/vue3-vite'

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.ts'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  // Props, events and slots tables come from Storybook's docgen server (vue-component-meta).
  framework: '@storybook/vue3-vite',
  core: { disableTelemetry: true },
}
export default config
