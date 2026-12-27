export const phases = [
  { days: '1–30', title: 'Understand and make it safe', items: ['Audit the three systems: page inventory, jQuery plugin map, risk ranking', 'Characterisation tests around money, validation and the riskiest flows', 'Vite + laravel-vite-plugin next to the old assets, feature flags, CI gates', 'First shared components in the library, chosen by how often the legacy UI repeats them'] },
  { days: '31–60', title: 'First cutovers', items: ['Quoting tool first: highest business value, money logic already pinned by tests', 'One page at a time behind a flag, old page kept as instant rollback', 'Mid-level developers own a context each, paired with me on the first page', 'API endpoints co-designed with the back-end developers from the OpenAPI contract'] },
  { days: '61–90', title: 'Scale the pattern', items: ['Customer portal and onboarding follow the same playbook', 'Retire legacy assets page by page once flags stay on for two weeks', 'Performance budget and accessibility checks enforced in CI', 'Patterns documented so the migration stops waiting on me'] },
  { days: '91–104', title: 'Login, last on purpose', items: ['The login page (L-039) moves once the portal and onboarding have run two quiet weeks on Vue', 'Vue login form, throttling, one message for a wrong email or password', 'Everyone signs in through it, so it goes last, behind its own flag like every other page'] },
]

export const delegation = [
  { who: 'Lead (me)', owns: 'Architecture, shared domain (money, validation), component library API, reviews, hard bugs' },
  { who: 'Mid-level developer A', owns: 'Quoting context: islands, use cases, tests; pairs with me on the first cutover' },
  { who: 'Mid-level developer B', owns: 'Customers + onboarding contexts; library components they need, reviewed by me' },
  { who: 'Back-end developers', owns: 'API endpoints from the OpenAPI contract; shared fixtures keep both sides honest' },
]
