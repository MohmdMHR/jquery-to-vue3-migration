# 0002 · Money as integers

**Decision:** amounts are integers in centimes, percentages are integers in basis points (20% = 2000), and rounding happens once per defined step, half away from zero ([rules](../../CONTRIBUTING.md#domain-rules-single-source-of-truth)).

**Problem.** The legacy quote screen used floats and `toFixed` at every step: half-cents rounded both ways, a 7% product taxed at 20%, discounts applied after VAT (L-002…L-005).

| Option | For | Against |
|---|---|---|
| Floats with careful rounding | Familiar | Still drifts; every developer must remember the traps |
| Decimal library | Exact | Another dependency on both sides; easy to mix with plain numbers |
| Integers in minor units (chosen) | Exact, fast, identical in JS and PHP, easy to test | Large products need BigInt / bcmath (done) |

**Consequences.** The same hand-computed fixtures run in TypeScript and PHP; property tests check the invariants (shares add up, totals never negative). Display formatting is the only place a decimal separator appears.
