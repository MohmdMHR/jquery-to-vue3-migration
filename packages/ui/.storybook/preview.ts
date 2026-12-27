import type { Preview } from '@storybook/vue3-vite'
import '../src/styles.css'

const preview: Preview = {
  parameters: {
    controls: { expanded: true },
    a11y: {
      // Fail the a11y panel on violations (WCAG 2.2 AA tags).
      options: { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
      test: 'error',
    },
  },
}
export default preview
