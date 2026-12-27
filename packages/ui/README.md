# @demo/ui

Accessible Vue 3 component library shared by the quoting tool, the customer portal and the onboarding platform.
Tailwind v4 design tokens (`src/tokens.css`), WCAG 2.2 AA, documented in Storybook.

```bash
pnpm --filter @demo/ui storybook        # http://localhost:6006
pnpm --filter @demo/ui test             # Vitest + Testing Library + axe-core
pnpm --filter @demo/ui build-storybook  # static docs in storybook-static/
```

```ts
import { UiButton, UiFormField, UiMoneyInput, useToast } from '@demo/ui'
import '@demo/ui/tokens.css' // or import src/styles.css in a Tailwind entry
```

| Component | Purpose | Accessibility pattern |
|---|---|---|
| `UiButton` | Actions; `loading` blocks double submit | Native `<button>`, `type="button"` default, `aria-busy` + `aria-disabled` while loading (stays focusable) |
| `UiInput` | Text-like inputs | Native input, `aria-invalid`, `aria-describedby` |
| `UiSelect` | Short fixed lists | Native `<select>` |
| `UiCombobox` | Async search and pick (customers) | APG editable combobox + listbox, `aria-activedescendant`, polite result count |
| `UiDataTable` | Sortable, paginated tables (10k rows) | `<table>` with required `<caption>`, `aria-sort`, sort buttons in headers, labelled pagination `nav` |
| `UiModal` | Confirmations and focused tasks | Native `<dialog>` `showModal()`: inert background, Escape, focus returns to opener |
| `UiStepper` | Wizard progress | `nav` + `ol`, `aria-current="step"`, sr-only state text |
| `UiFormField` | Label + hint + error wiring for any control | `<label for>`, hint/error ids passed to the control via slot props |
| `UiToast` + `useToast()` | Transient feedback | Polite live region for info, assertive for errors; errors never auto-dismiss; timer pauses on hover/focus |
| `UiBadge` | Status labels | Text, AA contrast tones |
| `UiMoneyInput` | Money entry in centimes, shown as `1.234,50` | Native input, `inputmode="decimal"`, currency linked by `aria-describedby`, string parsing (no float) |
| `UiTabs` | Section switching | APG tabs, roving tabindex, arrows/Home/End, automatic activation |
| `UiAlert` | Inline messages | Static by default; `live` gives `role="alert"` (danger) or `role="status"` |
| `UiSpinner` | Loading indicator | `role="status"` + sr-only label, or decorative; respects reduced motion |
| `UiDisclosure` | Show/hide details | Button with `aria-expanded` + `aria-controls` |

Helpers: `formatMinor`, `formatMoney`, `parseMoneyInput` (`src/lib/money-format.ts`), property-tested with fast-check.

Contrast ratios for every token pair are listed at the top of `src/tokens.css`.
Vitest runs axe-core on each component (colour contrast is excluded there because jsdom cannot render colours; it is checked on the built stories and real pages in Chromium).
