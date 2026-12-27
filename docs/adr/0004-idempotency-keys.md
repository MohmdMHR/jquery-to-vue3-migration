# 0004 · Idempotency-Key on every create request

**Decision:** every POST that creates something carries an `Idempotency-Key` (UUID). The same key with the same body returns the first result; the same key with a different body is refused (409). The key changes only when the user edits.

**Problem.** Double clicks, retries after a timeout and refreshes created duplicate quotes and applications (L-013, L-049). A disabled button alone does not cover a lost response.

| Option | For | Against |
|---|---|---|
| Disable the button | Easy | Useless after a timeout or a refresh |
| Detect duplicates by content | No client change | Two identical quotes can be legitimate |
| Idempotency keys (chosen) | Exact, safe to retry, standard (payments APIs use it) | Keys stored per row; cleanup needed at scale ([bottlenecks](../bottlenecks.md)) |

**Consequences.** The onboarding key is kept in sessionStorage with the payload it was made for, so a refresh mid-request still cannot duplicate. Concurrent same-key requests are decided by the data, not by error messages (hardening R9-01).
