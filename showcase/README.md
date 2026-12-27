# Showcase page

**In short:** one static page with the whole case. It bundles the Vue demo (runs in the browser with in-memory data, no server), the component library and screenshots of the real Laravel app.

## What's inside

| Path (after build) | What |
|---|---|
| `/` | The presentation: requirements, before/after code, measured numbers, plan, team, hardening |
| `/demo/` | The three systems running in the browser with in-memory data (no server needed) |
| `/storybook/` | The component library documentation |
| `/snapshots/` | Screenshots of the legacy and Vue pages from the running Laravel app ([script](../scripts/snapshots.mjs)) |
| `/videos/` | The recorded cutover and rollback ([script](../scripts/record-rollback.mjs)) |

## Open it

```bash
pnpm install
pnpm --filter @demo/showcase build
open showcase/dist/index.html                    # the page alone, straight from disk
pnpm --filter @demo/showcase exec vite preview   # the whole site, with /demo and /storybook
```

Publish: [deploy](../docs/deploy.md) (Cloudflare Pages or Vercel, static, no server).

![Legacy quote builder](public/snapshots/quote-legacy.png)
![Vue 3 quote builder](public/snapshots/quote-vue.png)
