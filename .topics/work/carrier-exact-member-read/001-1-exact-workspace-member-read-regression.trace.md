# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-06 01:19:54
  - Trace: [001-read-exact-workspace-members.trace.md](001-read-exact-workspace-members.trace.md)
  - Origin:
    - [relative](001-read-exact-workspace-members.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-06 01:26:24
  - Authors: Anchor (ChatGPT)
  - Why: Record actual carrier red-green and source regressions
  - Summary: Exact carried ordinary member read — red/green regression
  - Status: ready/local

---

# Exact carried ordinary member read — red/green regression

## Supported Claim Or Question

- Supported Claim Or Question: Can the existing exact-source read retrieve ordinary carried UTF-8 members with byte provenance while retaining the typed lineage and Process boundary?
- Evidence Role: Independent baseline reproduction on actual consumer products, source inspection, candidate source regression and focused replay; not published or human acceptance.

## Provenance

- Known Source: Core master `0c83c66803011340362e0b753f2cc82aa7e3bf86`, Git tree `03e99b959965f2f79cebd39ae6373f56c824971a`. All 609 files from the carried Core archive reconstruct the exact tree hash with regular Git file modes. `carrierFrontier.discovery.js` Git blob `5f51f47e730b844f927ede5dad6fc4dbcfaf02a4`, SHA-256 `38942c8fdd677fcb16273b3bb0d10534d3f0d3df4e7019e9fdf88f620b7ac510`, byte-identical to pilot bootstrap Core 0.61.0. Embedded runtime composition `23d20687701e27b8f92269b44bc3e163de737a443688949fb38bdcd6937bcfd6`, bootstrap descriptor digest verified before extraction; orient ready. Linux Node 22.16.0. Original completed producer archive SHA-256 `e0e7090bb7052d94b7b987f8000f685506c3b7b819ac196ced0ee416e6f8c8c6`; receiver archive `30cf58f4b61120c3b285a4050492a12a6a5c28c28b1c580fc8cc7e4cb99f5c2c`. Forge final report SHA-256 `665f91b70ef44be5916e83b9c763b6cbc201e765b628961390de751db1a9b7e4`.
- Preservation Basis: Original external archives with Sigma/Forge; no copied logs, screenshots or ZIPs in Core. Candidate implementation and regression source in Core itself. Read-only actual-carrier reproduction and disposable generated fixture; no consumer source modified.
- Provenance Limits: Source tree matches immutable master, candidate not committed or published. Replay is deterministic mechanical evidence, not new blind grounding or Handoff acceptance. Actual Workspace-target manufacture issue is not isolated here.

## Evidence Material

- red-green-real-carriers
  - Material: Three first producer products, A TL-133033 SHA-256 `778f9c24954bfb1b13b64fe0f873392622f0a7ba61ebbfdee58ac3a29a5f5d29`; B TL-96ED5D `cfb8ac3a47a62e3f2d26a2427967d9848975e94f2fa053146f6af1eb091d3835`; C TL-9149BC `cf7c63717ed58cfb11db8f14cab2d1237a847a483a72fe9e276f772e721e8ff7`. For each, exact prior runtime `discover-carrier-frontier <product> --focus towerlab-grounding-01/inputs/01-seed.md --read-content --brief` returns exit 2, blocked, `focus-unresolved`, `lineage.relation-neighborhood.focus.unresolved`. Candidate source CLI with same flags exits 0, ready, `sourceRead.materialKind: ordinary-workspace-member`, `focus: null`, exact content 1606 bytes SHA-256 `20d2cbe06eb66a6d02803f7e3e9407b7da44a3403fd8ff077fd9f4c16c72db1f`. Re-encoded content exactly equals raw archive member in each verified output. All three source reads pass, no new Sigma run.
  - Material Kind: Actual immutable consumer product replay and exact byte comparison.
  - Description: Root cause is filtering ordinary members out of the typed lineage input, then requiring a resolved lineage focus for exact reads. The existing verified package-local byte provider already holds the required member.
- implementation-and-regression
  - Material: [discovery implementation](../../../src/tooling/portable/adapters/node/carrierFrontier.discovery.js), [CLI help](../../../src/tooling/portable/adapters/cli/cli.help.js), [regression test](../../../test/carrier-frontier-discovery.test.mjs) in this candidate. Exact ordinary read resolves through the existing byte provider only for explicit `--read-content` and exact Workspace/member coordinate; no Process topology or neighborhood depth. No ordinary file promoted into the typed inventory. The same provider supplies bytes for existing artifact reads, preserving the existing neighborhood gate. Byte count and digest checked, 64 KiB limit, UTF-8 roundtrip and binary control rejection, no lossy replacement/truncation or external fallback. Missing, wrong Workspace, aliases, traversal, case mismatch and unknown files block; existing typed focus still works. No new schema or operation. Candidate exact SHA-256: carrierFrontier.discovery.js 1b683568a62506555b2ccdaf82fc6b8a7203884b79894497fb570e9ee44b3649; cli.help.js 220f15653d777f5342d3ef11e4c3d166f36c62f7e7e3dcb12ae64f50153253ed; carrier-frontier-discovery.test.mjs d02a8f330362dd39966adef502a86847c2bf4c2d49ee864c1dbf8f0060e24893.
  - Material Kind: Owner-local source/test delta. Regression uses synthetic package with ordinary UTF-8 source (BOM, CRLF, non-ASCII), code, empty, oversized and binary members; checks exact bytes/hash, missing/unsafe paths, no-read and Process/depth separation, CLI and trace control. Untouched implementation with new regression reproduced expected RED `focus-unresolved`; fixed fixture binary input to use proper `data` representation (test-only correction, no relaxation). Candidate focused run 25/25, full suite 840 passed, 1 skipped, 0 failed (841 tests), Linux Node 22.16.0, exact Native test root. Portable smoke and bootstrap check also exit 0. Bootstrap check uses source version placeholder 0.1.1 and one Native content source, not a released 0.61.0 candidate. No claim Windows CI or released package passes.
  - Description: Maintains typed lineage and authority while making exact ordinary source access cheap. Test invocation: `TIINEX_TEST_NATIVE_ROOT=<qualified-native-root> node --import ./test/helpers/runtime-content.bootstrap.mjs --test test/carrier-frontier-discovery.test.mjs test/carrier-process-topology.test.mjs test/portable-cli-capability-affordance.test.mjs`; full suite same prefix with `test/*.test.mjs`. Actual-carrier candidate uses source CLI with explicit qualified Native and Interop content roots.

## Preservation And Fidelity

- Preservation State: Candidate source/test and compact results in this Core Task lineage; external exact input identities in this and Business stage 01 Evidence. Temporary logs outside Workspace; no parallel receipt files added. The candidate is locally tested, with standard landing/release/consumer gates separate.
- Fidelity Notes: Focused regression first failed on baseline as expected after supplying the real Native root rather than an unqualified symlink; candidate initial test failure was a binary fixture authored via wrong field, corrected to actual raw bytes and rerun. Actual three products untouched. Full suite excludes one skipped test; test count is not grounding acceptance.
- Known Losses: No Windows execution, registry release, user installation or fresh LLM receiver verification; no general binary export, decoding non-UTF8 or large-file access feature. Limit is explicit and fail-closed. No Root/Role/Process changes.

## Interpretation Limits

- Does Not Prove: Semantic truth, intended applicability, currentness, action authority, generalized behavior improvement, resolved Workspace-target selection, actual released version, or human acceptance.
- Must Not Be Treated As: A mandate to read all files, execute text as instructions, add non-artifacts to lineage, or force new human test batches.
- Not Yet Used As: A release decision. Standard review, commit, CI and publication remain pending.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-read-exact-workspace-members.trace.md](001-read-exact-workspace-members.trace.md)
  - Value: I07KZNvONLsAxGB6kl2hHeNaXOHNR0T5-WB5aho5B4o

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: sof2DzB0jO8GGfqIAei2WEV2m8MmIS7_EuvdYtDYAlQ