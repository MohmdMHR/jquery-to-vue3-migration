# 90-day plan

**In short:** month 1 makes the code safe to change, month 2 moves the quoting tool to Vue 3, month 3 repeats the pattern for the portal and onboarding while the two developers take ownership. Each month ends with something the business can use.

| | Days 1–30: understand, make it safe | Days 31–60: first cutovers | Days 61–90: scale the pattern |
|---|---|---|---|
| **Code** | Audit and risk ranking; characterisation tests on money and validation; Vite + laravel-vite-plugin beside the old assets; flags; CI gates | Quoting tool on Vue behind a flag, then for everyone; API endpoints co-designed from the OpenAPI contract | Portal and onboarding on the same playbook; legacy assets removed page by page |
| **Component library** | Library skeleton, tokens, Storybook; first components chosen by how often the legacy UI repeats them | Components grow from real pages, not speculation | Library documented well enough that the back-end team can build simple screens with it |
| **Team** | 1:1 with each developer; agree standards together; first pairing sessions | Each mid-level developer owns a context; I review every PR within a day | Developers lead their own cutovers; I move to reviews, architecture and the hard cases |
| **Quality** | Baseline: axe score, page weight, error rate per page | No regression allowed on the baseline | Performance budget and axe enforced in CI |
| **Done when** | The team can change money code safely | First system fully on Vue, legacy page deleted | Migration runs without me as a bottleneck |

**Right after day 90 (weeks 13–14): the login page (L-039).** Staff and customers all sign in through it, so it moves last, once the portal and onboarding have run two quiet weeks on Vue. It gets a Vue form, throttling and a single "wrong email or password" message.

## First week

1. Run the app, read every page, list every script and plugin.
2. Meet the principal developer and the back-end developers: API pain points, deploy process.
3. Pair with each mid-level developer on a real ticket to see how they work.
4. Propose the cutover order (value × risk) and agree it with the team.

## Risks and how I handle them

| Risk | Mitigation |
|---|---|
| Hidden behaviour in legacy code | Characterisation tests before any rewrite |
| Two systems in parallel for too long | Delete legacy pages two quiet weeks after cutover |
| Bundle size grows | Shared runtime cached once; lazy chunk per system; budget in CI |
| Team overloaded | One page at a time; pairing on the first page of each context |
