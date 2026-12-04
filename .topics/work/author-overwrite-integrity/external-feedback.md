# Tiinex Core — destructive overwrite during author preflight or rejection

**Feedback target:** Tiinex Anchor / Core authoring owner  
**Suggested priority:** P0 — local continuity integrity and data-loss defect; qualify a correction before relying on overwrite/preflight in production.  
**Status:** External feedback candidate for triage and qualified incorporation. Not a Tiinex Handoff, accepted Decision, or completed regression receipt.

## 1. Finding and impact

`author --preflight --overwrite` can destroy an existing valid artifact even when the command reports `qualified-preflight` and `written: false`. A candidate that is rejected after writing can destroy the predecessor in the same way. The problem is in Core's common authoring path, not in SimBlockTower's adoption structure or the artifact's schema.

This breaks a fundamental expectation of preflight: qualification of a prospective change must not consume the valid state that it is assessing. A blocked candidate must not replace or remove existing qualified material. The result is particularly hazardous for LLM-driven authoring, because a successful preflight or a clean rejection may be treated as evidence that continuation can proceed from the original workspace. The affected artifact can be a Parent or governing Decision; subsequent grounding may then lose authority, break incoming links, or discover an incomplete lineage. Git may recover committed bytes, but does not guarantee recovery of uncommitted qualified work or its exact integrity state.

## 2. Exact observed and inspected sources

- Consumer snapshot: [Tiinusen/sim-block-tower@382aeaf41bd421a6be2a148288cae4f4af21b785](https://github.com/Tiinusen/sim-block-tower/commit/382aeaf41bd421a6be2a148288cae4f4af21b785), 2026-12-04 23:06:11 UTC.
- [Consumer migration review register](https://github.com/Tiinusen/sim-block-tower/blob/382aeaf41bd421a6be2a148288cae4f4af21b785/sources/adoption/audit-final-review.json), `semantic_pass_domain_contracts_03a_10b.author_preflight_incident`. The author reports the same loss on 14 existing files and exact restoration from backups before actual qualified authoring. Earlier `semantic_pass_1.authoring_incident` records disappearance of an existing construction Evidence after rejection for missing required Material.
- Inspected Core snapshot: [Tiinex/core@f6f71779b97a7a8a8bce18b07146fed790db1e67](https://github.com/Tiinex/core/tree/f6f71779b97a7a8a8bce18b07146fed790db1e67), [src/tooling/portable/adapters/cli/cli.common-author.js, lines 109–212](https://github.com/Tiinex/core/blob/f6f71779b97a7a8a8bce18b07146fed790db1e67/src/tooling/portable/adapters/cli/cli.common-author.js#L109-L212).
- Reported exact carried portable tool SHA-256: `86e7eacfb5a507d29406860f02bd3f07e9cdfafe979c6dd95afb8602259ceb6b`. The original tool bytes were not supplied to this reviewer. Qualify the exact carried version and compare it with current source/build rather than assuming byte identity from compatible behavior.

**Evidence classification:** consumer-reported actual occurrences plus independent static inspection of the pinned Core implementation. The destructive code path is established in that source. This reviewer has not independently executed the original portable tool or a full Core regression. No permanent consumer data loss has been demonstrated: the reported predecessors were restored.

## 3. Reproduction from a disposable qualified workspace

Do not run the reproducer against a live workspace, the only copy of an artifact, or a carrier that is needed for continuation. Use a disposable copy with a valid existing Decision, its qualified Parent and exact applicable schemas, a usable local runtime, and a valid author body. If the reported carrier is available, ground and qualify it with its declared bootstrap. An ordinary test fixture does not need a fabricated Handoff.

The reported example is the following command (paths are placeholders from the report; use the actual qualified workspace and candidate body):

```sh
node "$SCRATCH/tiinex.bootstrap/runtime/tools/tiinex-portable.mjs" \
  author "$SCRATCH/workspace" \
  --schema tiinex.decision.v1 \
  --path .topics/architecture/001-5-core-placement.decision.trace.md \
  --body "$SCRATCH/revision-early-contracts/001-5-core-placement.decision.trace.md.body" \
  --parent .topics/architecture/001-architecture.trace.md \
  --title 'Core placement technical contract' \
  --summary 'Core placement technical contract' \
  --why 'Consolidate exact early historical domain contracts at their existing owner; preserve source and scope without introducing new implementation or balance rules.' \
  --authors 'Forge (ChatGPT)' \
  --created-at '2026-12-03 13:43:52' \
  --overwrite --preflight
```

The historical sample's original file SHA-256 was `147c36626732a37d547031d4a5799afda6bd547d7fdc01ba60ce114ac31075fb`; Forge reports the same digest after restoration and a final successfully authored candidate with SHA-256 `9bec7e01ab287c81d61a8b84c03f6c755e62fe4594fac08e48f2256a21e3614c`. These are identities for the reported run, not the expected hashes of an arbitrary fixture.

### Case A — successful preflight against existing target

1. Capture exact original bytes and SHA-256, path existence, relevant continuation state and a bounded workspace inventory. Verify that the original is valid. Include at least one incoming Parent/reference in a regression fixture if practical.
2. Prepare a valid changed body for that exact path. Run `author ... --overwrite --preflight`.
3. Capture exit code and structured result. The reported case returns `status: qualified-preflight`, `artifact.written: false`, and claims no candidate or continuation-state mutation was retained.
4. Check the original path and raw hash, not merely the command result. The reported actual outcome is that the path is absent.
5. Expected: original path exists and bytes equal the original exactly, all incoming references remain resolvable, continuation state unchanged; no candidate or unintended workspace files retained.

Repeat with `--validate-only`, which shares the same branch at line 109.

### Case B — post-write validation rejection against existing target

Use an existing valid Evidence and a candidate missing a required Material declaration, as in the earlier consumer report. Ensure the fixture reaches the write and subsequent audit/stage blocking branch. A rejection during initial reference qualification or rendering occurs before the write and is not sufficient to test this defect.

Run `author ... --overwrite` with the invalid body. The result should be blocked, or a qualified validation error should be reported. The original bytes and continuation state must remain unchanged. Repeat with `--preflight` and a deliberately injected post-write exception. Record the actual failure stage rather than relying on message wording. The pinned source's post-write blocking and exception cleanup paths delete the target.

### Case C — controls

- Valid new-path preflight: no persistent artifact, no continuation-state change; no unrelated file changes.
- Existing target without overwrite: fail without changing target.
- Valid existing-target overwrite without preflight: persist only the qualified replacement, with explicit correct state and references; distinguish this from intentional no-op preflight.
- Blocked new-path author: no invalid candidate retained by default.

## 4. Root cause in inspected code

The existing path is reused as temporary candidate storage. At line 136, `writeFile(artifactPath, markdown, { encoding: 'utf8', flag: flags.overwrite ? 'w' : 'wx' })` truncates/replaces the original when overwrite is set. Only then does the function load and audit the candidate and stage the draft (lines 138–158).

| Path | Inspected behavior | Effect if target existed |
|---|---|---|
| Blocking audit/stage errors | Line 162 `await rm(artifactPath, { force: true })` | Deletes the overwritten target; predecessor not restored |
| Successful preflight | Line 178 same `rm`, then `written: false` | Deletes the overwritten target despite successful preflight |
| Exception after successful write | Line 210 removes target when `wrote` and not `keep-invalid` | Same loss of predecessor |
| Successful ordinary author | Lines 191–207 update continuation state and report written | Candidate intentionally retained; publication/state ordering should be covered by regression |

There is no predecessor snapshot or restoration on these branches. `wrote` refers to whether the candidate has been written, not whether the path existed before the operation. `keep-invalid` changes exception cleanup only and is not a safe solution: it can leave an invalid replacement. Initial checks before line 136 can fail safely, so not every authoring rejection triggers the defect. A write failure partway through truncation or a failure during continuation-state update also deserves fault-injection coverage; this report has not reproduced either.

## 5. Requested disposition and qualification criteria

Route this to the Core owner for transactional authoring correction. Suggested architecture, not a mandated implementation: qualify candidate bytes in memory or an isolated staging view that preserves the actual target's logical path and reference resolution. Retain the original until all required validation has succeeded. Preflight should not publish a candidate at the live path at all. For a qualified ordinary overwrite, use a safe commit/replace boundary with input-drift detection and appropriate recovery of artifact and continuation state if commit fails. Keep existing schema, integrity and source-authority checks; do not make a second authoring/validation system.

A minimal patch that simply restores a backup in the normal return path would address the reported success branch but is insufficient as the sole long-term contract: post-write errors, process interruption, stale input and concurrent edits can still expose or destroy qualified state. Design the boundary against the actual Core runtime and filesystem support. Do not silently downgrade an unsafe overwrite to success. Preserve any explicit diagnostic/keep-invalid behavior without replacing an already valid artifact unless separately and explicitly authorized.

Regression criteria (all in disposable workspaces):

1. Pre-existing artifact's raw bytes, path and relevant continuation-state bytes remain identical after both successful and blocked preflight, including `--validate-only`.
2. A rejected overwrite and an exception during audit or staging leave the previous valid artifact intact. No invalid replacement becomes discoverable as current.
3. Valid ordinary overwrite retains only the fully qualified new bytes; state references agree with the resulting artifact. Test failure during final commit/state publication and ensure no silent partial success.
4. New-path author/preflight/rejection and no-overwrite collision behavior remain correct. Cover `keep-invalid` explicitly. Include a child/incoming link and check the applicable Parent digest behavior; do not imply that changing a Parent automatically authorizes unrelated descendant rewrites.
5. Simulate input drift and, where supported, interruption or concurrent authoring. Fail closed without overwriting someone else's later work. No unrelated workspace mutation or remote mutation.
6. The command result distinguishes non-persistence of a candidate from preservation of the predecessor. `written: false` must not conceal removal or alteration of an existing file.
7. Run tests against source and the actual manufactured portable tooling distribution; report exact versions, commands, results and limits. Add regressions at the common Core owner, not in every consumer repository.

**Containment recommendation pending correction:** warn consumers about the affected overwrite path, especially preflight and rejected candidates; avoid that combination on live artifacts. Preserve exact recoverable checkpoints, use disposable copies for investigation, and select only a Core-qualified safe path for actual changes. Do not advise `--keep-invalid`, blind resealing, or manual renumbering as a substitute for transactional behavior. This containment is not a permanent migration requirement or permission to write remote repositories.

## 6. Limits and handoff boundary

This is a request for Core triage and correction, not a change to the Tiinex schemas, SBT product semantics, or a declaration of a qualified defect lifecycle. Suggested P0 priority is a reviewer judgment based on demonstrated local destruction of existing valid material and the absence of a general recovery guarantee. No patch was applied, no repository mutated, no full end-to-end regression executed by this reviewer. The consumer restored reported losses; confirm the specific version and regression before closing the issue. If upstream already has a qualified correction, verify the exact carried runtime contains it and execute the relevant tests rather than duplicating work.
