# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-07 18:44:17
  - Trace: [001-resolve-explicit-authoring-destinations-before-local-writes.trace.md](001-resolve-explicit-authoring-destinations-before-local-writes.trace.md)
  - Origin:
    - [relative](001-resolve-explicit-authoring-destinations-before-local-writes.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-07 18:44:19
  - Authors: Anchor (ChatGPT)
  - Summary: Explicit destination regression
  - Status: ready/local

---

# Explicit destination regression

## Supported Claim Or Question
- Supported Claim Or Question: Does common authoring honor explicit roots and expose the actual destination before mutation?
- Evidence Role: Isolated predecessor reproduction and executed local regression.

## Provenance
- Known Source: Core `src/tooling/portable/adapters/cli/cli.common-author.js`, `cli.run.js`, `cli.help.js` and `test/common-author-destination.test.mjs`; exact predecessor carrier SHA-256 `4fab529755db1182d295b36e6ff6b896a3351ecf38a6933bf074d69313574920`.
- Preservation Basis: Compact result plus reproducible source and tests; no raw execution logs carried.
- Provenance Limits: Linux Node local paths only; historical actor's stray file not accessed or removed.

## Evidence Material
- reproduction
  - Material: Exact predecessor runtime invoked with `author --root <intended>` while in a separate temporary cwd. Preflight qualified without absolutePath; apply qualified but wrote `.topics/001-probe.trace.md` and `.tiinex/continuation.json` in cwd; intended root remained empty.
  - Material Kind: Executed negative reproduction.
  - Description: `--root` was silently ignored; not a semantic cultivation defect.
- correction
  - Material: Explicit positional root or `--workspace`/`--root`, reject inconsistent or missing roots, unsupported/repeated/boolean flags and conflicting path/directory selectors. Preflight projects root and absolute destination, optional `--expected-absolute-path` rejects unexpected destination before mutation. Intentional independent scratch roots remain available.
  - Material Kind: Implementation and executed regression.
  - Description: New strict CLI validation is an intentional compatibility change; use explicit `.` for cwd. No automatic inferred ownership or filesystem sandbox.
- verification
  - Material: Three destination regressions, four decision-guidance regressions, complete Core suite 863/863, portable smoke and bootstrap-check passed; Native 14/14 passed.
  - Material Kind: Executed local tests.
  - Description: Mechanical compatibility within tested scope; no remote or host acceptance.

## Preservation And Fidelity
- Preservation State: Corrected candidate and tests in Core; predecessor intact.
- Fidelity Notes: Distinguish tool-level destination consistency from semantic authority.
- Known Losses: No Windows-specific verification or repair of prior actor's unrelated local filesystem.

## Interpretation Limits
- Does Not Prove: Every possible path is authorized or filesystem isolation.
- Must Not Be Treated As: A semantic Workspace selection or permission grant.
- Not Yet Used As: Published release.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-resolve-explicit-authoring-destinations-before-local-writes.trace.md](001-resolve-explicit-authoring-destinations-before-local-writes.trace.md)
  - Value: A3cuYmSCwPg6vGCNbK6_Des4vq1-e0OQMAiBKsRuNdw

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: eXxiuP8Q-Upx3HjUFUVCl-97GOQtx_cxzjI2ZZxdDrw