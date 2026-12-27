# Deploy

**In short:** the showcase is a static site (one command to publish on Cloudflare Pages or Vercel); the full Laravel application runs with Docker.

## The showcase page (Cloudflare Pages, static)

Live: https://jquery-to-vue3-migration.pages.dev/ (demo at `/demo/`, Storybook at `/storybook/`).

The showcase is a static site: the page, the live Vue demo (`/demo/`, in-memory data), the Storybook (`/storybook/`) and real screenshots of the Laravel app (`/snapshots/`). Cloudflare Pages cannot run PHP, so the Laravel side is shown through those screenshots; the full stack runs with `docker compose` (see [local-setup.md](local-setup.md)).

Build output: `showcase/dist` (about 11 MB, ~160 files, nothing near the 25 MiB per-file limit). Headers: `showcase/public/_headers`.

### Option A: direct upload with Wrangler (simplest)

```bash
pnpm install
pnpm --filter @demo/showcase build
npx wrangler login
npx wrangler pages project create jquery-to-vue3-migration --production-branch main
npx wrangler pages deploy showcase/dist --project-name jquery-to-vue3-migration
```

The last command prints the `*.pages.dev` URL. Re-run the build and deploy commands to publish an update.

### Option B: Git integration (deploys on every push)

Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick the repository, then:

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `npx -y pnpm@12.14.0 install --frozen-lockfile && npx -y pnpm@12.14.0 --filter @demo/showcase build` |
| Build output directory | `showcase/dist` |
| Root directory | (leave empty: repository root) |
| Environment variable | `NODE_VERSION` = `22` (also set by `.node-version`) |

The build needs no secrets and no PHP: the metrics (`metrics/metrics.json`) and screenshots (`showcase/public/snapshots/`) are committed.

### Refresh the numbers and screenshots before a deploy

```bash
node scripts/metrics.mjs      # tests, coverage, page weight, Lighthouse (needs PHP + Chrome)
node scripts/snapshots.mjs    # screenshots of the running Laravel app
```

Commit the changed `metrics/` and `showcase/public/snapshots/` files, then deploy.

### Repository links on the page

The page links to `https://github.com/MohmdMHR/jquery-to-vue3-migration`. If the repository gets another name, change `REPO` in `showcase/src/data/requirements.ts`.

### Alternative: Vercel (free tier)

`vercel.json` at the repository root holds the same build and headers (Storybook gets `SAMEORIGIN`, everything else `DENY`).

```bash
npx vercel login
npx vercel            # first run links the project; accept the settings read from vercel.json
npx vercel --prod     # publish
```

Or Git import: vercel.com → Add New → Project → import the repository. Leave the Root Directory at the repository root; build command, output directory (`showcase/dist`) and headers come from `vercel.json`. Set Node.js 22 in Project Settings if Vercel does not pick it from `.node-version`/`engines`.

## The full Laravel stack

Not on Cloudflare Pages. Run it locally or on any Docker host with `docker compose --env-file .env.docker up --build` ([local-setup.md](local-setup.md)).
