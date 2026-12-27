# How a new endpoint is made (contract first)

**In short:** front-end and back-end agree on the endpoint in one small file first, then build at the same time (the front end against an in-memory gateway typed from that file), and shared test cases prove both sides agree before anything ships.

```mermaid
flowchart LR
  P[1. Propose<br/>edit openapi.yaml] --> R[2. Review together<br/>one PR, front + back]
  R --> M[3. Fake<br/>in-memory gateway]
  M --> F[4a. Front-end builds<br/>against the fake]
  R --> B[4b. Back-end builds<br/>the real endpoint]
  F & B --> X[5. Prove<br/>shared fixtures + generated types in CI]
```

| Step | Who | What | Done when |
|---|---|---|---|
| 1. Propose | Whoever needs it | Add the path and schemas to `contracts/openapi.yaml` (request, responses incl. 401/403/422/429) | The PR shows the whole contract in one diff |
| 2. Review | Front-end lead + a back-end developer | Names, types, error shapes, auth, pagination, idempotency for creates | Both approve; rules shared by both sides get a row in `contracts/fixtures/` |
| 3. Fake | Front-end | Regenerate the types (`pnpm --filter @demo/app gen:api`) and add the call to the context's in-memory gateway (e.g. [in-memory-quote-gateway.ts](../app/src/contexts/quoting/infrastructure/in-memory-quote-gateway.ts)) with realistic data and the contract's 4xx answers; the [standalone demo](../showcase/README.md) runs every screen on these fakes | The UI can be built and demoed without waiting |
| 4a. Front-end | Context owner | `pnpm --filter @demo/app gen:api` regenerates the types; the gateway uses them | Unit tests with an in-memory gateway pass |
| 4b. Back-end | Back-end developer | Form Request + controller + resource matching the contract; PHPUnit runs the shared fixtures | Feature tests pass on SQLite and MySQL |
| 5. Prove | CI | `check:api` fails if types and contract drift; both suites run the same fixtures | Green pipeline, then the island goes behind its flag |

## Rules of thumb

- **Errors are part of the contract.** Every endpoint lists its 4xx answers; the UI has a message for each ([http.ts](../app/src/shared/api/http.ts)).
- **Creates are idempotent.** Any POST that creates something takes an `Idempotency-Key` ([ADR 0004](adr/0004-idempotency-keys.md)).
- **The server owns business rules.** The client may preview, the server decides ([ADR 0003](adr/0003-server-computes-totals.md)).
- **One fixture beats two explanations.** If front and back must agree on a rule, write the cases once in `contracts/fixtures/` and let both test suites run them.

Next step, not done yet: response-schema tests in PHPUnit that validate real responses against `openapi.yaml` ([bottlenecks](bottlenecks.md#4-contracts-and-data-model)).
