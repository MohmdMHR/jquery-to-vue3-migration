# Accessibility (target: WCAG 2.2 AA)

**In short:** every screen works with a keyboard and a screen reader, meets WCAG 2.2 AA (the accessibility standard most public and large clients ask for), and is checked automatically on every change. The quote builder went from 54 to 100 on Lighthouse accessibility.

| What | How | Checked by |
|---|---|---|
| Labels on every control | `UiFormField` renders `<label for>`, hint and error, wires `aria-describedby` and `aria-invalid` | axe in component tests and E2E |
| Keyboard only | Native buttons and inputs; APG patterns for combobox, tabs, dialog, disclosure | `ui` keyboard tests, E2E keyboard-only quote |
| Visible focus | `:focus-visible` ring from tokens (legacy removed outlines, L-056) | manual + Storybook |
| Focus management | Wizard moves focus to the new step heading; modal returns focus to the opener | E2E "focus moves…", `UiModal.test.ts` |
| Announcements | `UiToast` live regions (assertive for errors, never auto-dismissed), `UiAlert live`, totals panel `aria-live="polite"` | `UiToast.test.ts` |
| Errors not by colour alone | Text message linked to the field | E2E "errors are announced" |
| Contrast | Token pairs computed for AA (ratios in `tokens.css`) | axe in real Chrome on every migrated page (E2E); Storybook a11y panel for stories (manual) |
| Tables | `<caption>`, `scope`, `aria-sort` on sortable headers | `UiDataTable.test.ts`, E2E list |
| History | Back/forward move between wizard steps | E2E "browser Back…" |
| Skip link | First focusable element on every page | manual |

## Measured

Lighthouse accessibility on the quote builder: legacy 54 → migrated 100 (see `metrics/README.md`). E2E runs axe with `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa` on every migrated page and step: zero violations allowed.

## Limits of automation

Automated checks catch only part of real accessibility problems. Before a cutover, one person does a keyboard-only pass and a VoiceOver/NVDA pass on the page. That is part of the definition of done.
