import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

/** Layer rules (CONTRIBUTING.md): ui -> application -> domain; infrastructure implements application ports. */
const domainBans = {
  patterns: [
    { group: ['vue', 'pinia', 'vee-validate', '@demo/ui'], message: 'Domain code is pure TypeScript: no framework imports.' },
    // aliases and relative paths alike (R10-02)
    { group: ['**/application/**', '**/infrastructure/**', '**/ui/**', '@/shared/api/**', '@/shared/bridge/**', '**/shared/api/**', '**/shared/bridge/**', '../api/**', '../bridge/**', '@/islands/**', '**/islands/**', '@/standalone/**', '**/standalone/**'], message: 'Domain must not depend on outer layers.' },
  ],
}
const applicationBans = {
  patterns: [{ group: ['**/infrastructure/**', '**/ui/**', '@demo/ui'], message: 'Application depends on ports, not adapters or UI.' }],
}

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/storybook-static/**', '**/coverage/**', 'legacy/**', 'playwright-report/**', 'test-results/**', '**/*.d.ts', 'emails/**', 'metrics/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser, extraFileExtensions: ['.vue'] } },
  },
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'vue/multi-word-component-names': 'off',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/no-v-html': 'error',
      'no-restricted-syntax': ['error', { selector: "CallExpression[callee.property.name='innerHTML']", message: 'No innerHTML.' }],
    },
  },
  { files: ['app/src/contexts/*/domain/**/*.ts', 'app/src/shared/domain/**/*.ts'], ignores: ['**/*.test.ts'], rules: { 'no-restricted-imports': ['error', domainBans] } },
  { files: ['app/src/contexts/*/application/**/*.ts'], ignores: ['**/*.test.ts'], rules: { 'no-restricted-imports': ['error', applicationBans] } },
  { files: ['app/src/contexts/*/domain/**/*.ts'], ignores: ['**/*.test.ts'], rules: { '@typescript-eslint/no-non-null-assertion': 'error' } },
  {
    // domain is pure: no I/O globals and no hidden clock (R6-05)
    files: ['app/src/contexts/*/domain/**/*.ts', 'app/src/shared/domain/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...['fetch', 'XMLHttpRequest', 'localStorage', 'sessionStorage', 'document', 'window', 'navigator', 'globalThis', 'self', 'location'].map((name) => ({ name, message: 'Domain code is pure: pass data in, do I/O in infrastructure.' }))],
      'no-restricted-properties': ['error', { object: 'Date', property: 'now', message: 'Inject the clock instead of calling Date.now() in domain code.' }],
      'no-restricted-syntax': [
        'error',
        { selector: "CallExpression[callee.property.name='innerHTML']", message: 'No innerHTML.' },
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'new Date() is a hidden clock: inject it (R7-06).' },
        { selector: 'ImportExpression', message: 'No dynamic imports in domain code (R7-06).' },
      ],
    },
  },
)
