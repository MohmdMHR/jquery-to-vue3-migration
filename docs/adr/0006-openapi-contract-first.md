# 0006 · OpenAPI contract first

**Decision:** a new endpoint starts as a change to `contracts/openapi.yaml`, reviewed by front-end and back-end together. TypeScript types are generated from it; CI fails if they drift. Business rules shared by both sides live in fixture files both test suites run.

**Problem.** Front-end and back-end disagreed silently (different phone rules: L-028; client-only validation: L-045).

| Option | For | Against |
|---|---|---|
| Code first, document later | Fast at first | Documentation drifts; types hand-written |
| Generate the spec from Laravel code | Never drifts from the server | Front-end waits for the back-end |
| Contract first (chosen) | Both sides build in parallel (front end on in-memory fakes typed from the contract), types generated, review in one place | The spec can drift from real responses; response-schema tests are the next step |

**Consequences.** [API workflow](../api-workflow.md): propose, review, build in parallel on typed fakes, prove with fixtures.
