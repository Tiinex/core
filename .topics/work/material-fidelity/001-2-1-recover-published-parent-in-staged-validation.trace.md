# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-16 23:27:52
  - Trace: [001-2-staged-validation-external-parent-finding.trace.md](001-2-staged-validation-external-parent-finding.trace.md)
  - Origin:
    - [relative](001-2-staged-validation-external-parent-finding.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-17 00:21:10
  - Authors: Anchor
  - Summary: Recover the exact published Parent during staged validation
  - Status: ready/local

---

# Recover the exact published Parent during staged validation

## Supported Claim Or Question
- Supported Claim Or Question: Can the existing staged gate accept a valid published external Parent using the same exact proof as the editor, without auditing unrelated work or weakening integrity?
- Evidence Role: Corrective source and executed regression of the earlier staged-validation finding.

## Provenance
- Known Source: [Original finding](001-2-staged-validation-external-parent-finding.trace.md), Core-002-2 source and the exact published [Business Tooling Project](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md), Git blob f685c89ffc0fcd3551737b9d2c42e37722045d7f. Parent bytes had previously been compared with the immutable GitHub source.
- Preservation Basis: Same editor Parent qualifier and exact host-read representation, no new verifier. [Core regression](001-3-core-validation.txt), [focused tests](001-3-focused.txt), [actual earlier staged-set replay](001-2-1-stage-replay.txt).
- Provenance Limits: Source runtime and explicit read receipt in Linux; no live Windows GitHub read in this environment. Host integration and release acceptance remain separate.

## Evidence Material
- shared-projection
  - Material: [Staged validation](../../../src/tooling/portable/editor/staged.validation.js), [existing external Parent qualifier](../../../src/tooling/portable/editor/editor.externalParents.js), [CLI bridge](../../../src/tooling/portable/adapters/cli/cli.operator-bridge.js), [regression](../../../test/editor-pinned-parent-resolution.test.mjs).
  - Material Kind: Maintained source and regression.
  - Description: Staged validation projects commit-pinned targets only from the actual staged local Parent closure, accepts explicit host reads, and delegates identity/hash/self/child-target checks to editor assistance. Missing, mismatched and wrong-revision reads remain blocked. No remote write, inferred Parent, source substitution or validation bypass. Unrelated non-staged artifacts do not request reads. Host performs at most one retry with available exact reads.
- executed-results
  - Material: [Staged-set replay](001-2-1-stage-replay.txt), [full validation](001-3-core-validation.txt).
  - Material Kind: Read-only actual candidate and source regression receipts.
  - Description: The previously blocked staged artifact set now returns ready/clean with zero findings when supplied the exact published Parent read. Full Core 984/984 plus portable and bootstrap. Invalid reads remain blocked in the targeted control. This uses the existing material projection; it does not change the separate Git-index versus working-tree material-selection contract.

## Preservation And Fidelity
- Preservation State: Original blocker receipt remains unchanged. This is the owner-local correction. Host recovery belongs to VS Code, not Core networking.
- Fidelity Notes: The projected read target is a resolution request, not authority. Core still qualifies returned bytes; no read means the original unresolved gate result persists.
- Known Losses: No installed Windows UI, clean registry composition or release publication verified here.

## Interpretation Limits
- Does Not Prove: A commit or push occurred, or a published extension contains the correction.
- Must Not Be Treated As: Permission to weaken staged validation, alter Parent or skip human review.

- Not Yet Used As: Human acceptance or publication.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-2-staged-validation-external-parent-finding.trace.md](001-2-staged-validation-external-parent-finding.trace.md)
  - Value: fL2OjPyc6nMW7K3NBxq4OBmCoh2H56ss5nUxUcn4Z9c

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: RBEw8-bClW79SBUU0NS2877QO-PwYe5qlBwuAkHRzw0