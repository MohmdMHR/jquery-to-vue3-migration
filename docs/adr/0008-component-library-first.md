# 0008 · Build the component library before the pages

**Decision:** shared, accessible components (`@demo/ui`) come first, documented in Storybook, each with a keyboard test and an axe check. Pages are assembled from them.

**Problem.** The legacy UI copy-pastes widgets that drift apart (L-032), uses divs as buttons and inputs without labels (L-023, L-024).

| Option | For | Against |
|---|---|---|
| Build pages, extract components later | Faster first page | Extraction rarely happens; three systems drift |
| Adopt a third-party UI kit | Many components ready | Hard to match the brand; accessibility varies; heavy |
| Own small library on Tailwind tokens (chosen) | Exactly what the three systems need, accessible by construction, documented | Upfront cost on the first pages |

**Consequences.** New components need a story and an axe test (CONTRIBUTING). The library is how the back-end team can build simple screens without front-end help.
