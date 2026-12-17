# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-17 20:44:25
  - Trace: [001-retire-superseded-core-execution-history-at-release-checkpoint.trace.md](../work/release-lineage-reduction/001-retire-superseded-core-execution-history-at-release-checkpoint.trace.md)
  - Origin:
    - [relative](../work/release-lineage-reduction/001-retire-superseded-core-execution-history-at-release-checkpoint.trace.md)
- Current
  - Current Schema: [tiinex.reduction.v1](https://github.com/Tiinex/docs/blob/34c90267cda510ee74c24970167a36453278e490/.topics/.schemas/reduction/tiinex.reduction.v1.schema.md)
  - Created At: 2026-12-17 20:44:42
  - Authors: Anchor
  - Why: Retire superseded execution history after the published release candidate checkpoint
  - Summary: Retire superseded Core execution history
  - Status: ready/local

---

# Retire superseded Core execution history

## Source Context

- carrier-only
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/author-destination/001-1-explicit-destination-regression.trace.md`
    - sha256: `9af7088963b99900186f980505e98f2254bec4cd58be024a904e9a2b3d7fd541`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/author-destination/001-resolve-explicit-authoring-destinations-before-local-writes.trace.md`
    - sha256: `bbcc635ba245a0e57af62c74cd13c137b76f2b085b5a39ad85de14b88b906dc9`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-and-contract-projections/001-1-qualified-ordinary-member-discovery-and-composed-schema-guide-re.trace.md`
    - sha256: `6a233d205ff5676d3d614996b24b23a70e2cfc9a4c2d9924ff0a577200b437da`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-and-contract-projections/001-correct-incomplete-carried-member-and-schema-contract-discovery.trace.md`
    - sha256: `977c14903d3e9dabdfecbcc73e415f4807363d3f6198ea38c574d965ff6a4b88`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-1-measured-portable-qualification-improvements-and-core-ci-regress.trace.md`
    - sha256: `6243ccb72b6f868a8094dfcdbe0fc65437943d85fad27d9d7c7dc35a580fd376`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-2-additional-portable-archive-qualification-and-discovery-comparis.trace.md`
    - sha256: `abd48044d19127ba5ad99be7874cec31c85047e21a4d2cf7674b637afe5076fb`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md`
    - sha256: `6697601e51a7fa3d5f89a3fc1e56530433e3bcde5240f55b00b88e48ffe870e0`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-1-reusable-capability-discovery-regression.trace.md`
    - sha256: `f3f5e69555f16dd37b9ff0c6d058c9a61866f2de8ed6b229a8c123f0ec3b81f7`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-2-1-bootstrap-discovery-context-regression.trace.md`
    - sha256: `47b6d250234c3317740e17b75e0d902566ed9a6c265e248c19405f3e674a5df8`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-2-bootstrap-discovery-and-context.trace.md`
    - sha256: `22dee2bd787a7cb8b320b2506c462cf7f9fe33c02bc84494ba41d0649dcf860f`
  - Source: `tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-discover-and-plan-reusable-capabilities.trace.md`
    - sha256: `e5f0da12e6ef446219cd41d6f77dde8ca1663369f7c457b3348cf332889ce217`

## Carry-Forward State

The published Core source and regression tests remain the operational implementation. This Reduction retires four historical execution lineages, not the underlying capabilities or their current constraints.

- Explicit author destination: reject missing/conflicting roots and unsupported flags; expose exact absolute destination during preflight and bind expected path where supplied. Historical regression: 863/863 Core, 14/14 Native, local portable and bootstrap checks. No filesystem-sandbox or ownership inference.
- Ordinary member discovery and Schema Guide: qualified member discovery remains distinct from semantic inventory and authority. Exact text reads and composed schema obligations (including inherited Interpretation Limits) must remain visible. Earlier local candidate: 864/864 Core and 14/14 Native; no external actor/installed acceptance.
- Discovery performance: native SHA-256 and CRC32 retain portable fallbacks and exact verification; independent-root and grouped comparison results are scope-bound, never mutation authority. Prior measurements (Linux) were 2.283 to 0.913 s for orientation, additional CRC32 median 1.105 to 0.817 s, 17-root mapping 7.248 to 1.413 s, and grouped comparison 6.568 to 3.197 s; no universal Windows latency claim. Native guidance CI fixture was made independent of a missing pinned method; 867/867 then 869/869 local Core results. Current host evidence remains in VS Code release frontier.
- Reusable capability and bootstrap discovery: distinguish qualified runtime catalog/Entry/Target/Scaffold from carried inventory and authority. Additive scaffold planning remains read-only. Scratch is optional when not meaningful; explicit Parent/no-parent and actual workspace targets remain available. No forced process invocation, inferred relationship or mandatory semantic gate. Current code, Native entries and Business behavioral investigation survive; actual cold actor use is not inferred.
- Keep the current material fidelity/Collector, staged validation, role/Workspace identity, author overwrite safety, first-use and decision-time guidance work visible. Registry, official Windows VSIX, hosted CI and broader actor qualification remain separately open.

### Reduced Leaves / Expansion Boundary

- **001-1-explicit-destination-regression.trace.md**
  - Leaf: [leaf](tiinex-core-003.handoff-package.zip::core::.topics/work/author-destination/001-1-explicit-destination-regression.trace.md)
  - Collapse To: [historical endpoint](tiinex-core-003.handoff-package.zip::core::.topics/work/author-destination/001-resolve-explicit-authoring-destinations-before-local-writes.trace.md)
  - Disposition: retired
  - Why: historical execution detail superseded by the maintained implementation and retained current work; exact source remains recoverable.
- **001-1-qualified-ordinary-member-discovery-and-composed-schema-guide-re.trace.md**
  - Leaf: [leaf](tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-and-contract-projections/001-1-qualified-ordinary-member-discovery-and-composed-schema-guide-re.trace.md)
  - Collapse To: [historical endpoint](tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-and-contract-projections/001-correct-incomplete-carried-member-and-schema-contract-discovery.trace.md)
  - Disposition: retired
  - Why: historical execution detail superseded by the maintained implementation and retained current work; exact source remains recoverable.
- **001-1-measured-portable-qualification-improvements-and-core-ci-regress.trace.md**
  - Leaf: [leaf](tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-1-measured-portable-qualification-improvements-and-core-ci-regress.trace.md)
  - Collapse To: [historical endpoint](tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md)
  - Disposition: retired
  - Why: historical execution detail superseded by the maintained implementation and retained current work; exact source remains recoverable.
- **001-2-additional-portable-archive-qualification-and-discovery-comparis.trace.md**
  - Leaf: [leaf](tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-2-additional-portable-archive-qualification-and-discovery-comparis.trace.md)
  - Collapse To: [historical endpoint](tiinex-core-003.handoff-package.zip::core::.topics/work/discovery-performance-ci/001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md)
  - Disposition: retired
  - Why: historical execution detail superseded by the maintained implementation and retained current work; exact source remains recoverable.
- **001-1-reusable-capability-discovery-regression.trace.md**
  - Leaf: [leaf](tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-1-reusable-capability-discovery-regression.trace.md)
  - Collapse To: [historical endpoint](tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-discover-and-plan-reusable-capabilities.trace.md)
  - Disposition: retired
  - Why: historical execution detail superseded by the maintained implementation and retained current work; exact source remains recoverable.
- **001-2-1-bootstrap-discovery-context-regression.trace.md**
  - Leaf: [leaf](tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-2-1-bootstrap-discovery-context-regression.trace.md)
  - Collapse To: [historical endpoint](tiinex-core-003.handoff-package.zip::core::.topics/work/reusable-capability-discovery/001-discover-and-plan-reusable-capabilities.trace.md)
  - Disposition: retired
  - Why: historical execution detail superseded by the maintained implementation and retained current work; exact source remains recoverable.

## Loss And Uncertainty

Historical attempts, detailed test conditions and intermediate measurements are removed from the current Workspace view. No new lifecycle acceptance, Windows/registry/hosted CI outcome or unresolved semantic question is inferred. Preserve the exact pre-delete `tiinex-core-003.handoff-package.zip` outside Git. The same removed trace bytes were independently matched to published Git blobs at the commits listed below; existing deeper historical dependencies retain their original declared recovery limits.

## Validation

Actor-reviewed after Sigma confirmed the first commit and push. Exact carrier Workspace and candidate preimages verified by the maintained reduction-preflight; destructive apply is separately conditional on eligible and exact currentness/reissue proof. Published GitHub blob SHA-1 for each trace matched the local preimage, with original declared self integrity below. The Source Context uses the exact carrier coordinates required by the local maintenance adapter, and the published immutable links also permit recovery without relying solely on this ZIP.

- [001-1-explicit-destination-regression.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/author-destination/001-1-explicit-destination-regression.trace.md) — c14n-v2 `eXxiuP8Q-Upx3HjUFUVCl-97GOQtx_cxzjI2ZZxdDrw`
- [001-resolve-explicit-authoring-destinations-before-local-writes.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/author-destination/001-resolve-explicit-authoring-destinations-before-local-writes.trace.md) — c14n-v2 `A3cuYmSCwPg6vGCNbK6_Des4vq1-e0OQMAiBKsRuNdw`
- [001-1-qualified-ordinary-member-discovery-and-composed-schema-guide-re.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/discovery-and-contract-projections/001-1-qualified-ordinary-member-discovery-and-composed-schema-guide-re.trace.md) — c14n-v2 `ncEDAe6T8GViVOVdv40kLgz6YUdpWPSDvGyoStlrQCI`
- [001-correct-incomplete-carried-member-and-schema-contract-discovery.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/discovery-and-contract-projections/001-correct-incomplete-carried-member-and-schema-contract-discovery.trace.md) — c14n-v2 `-kAmGiLP8ySQwCKtvx7WzbK8bp1NAaOJt8IHDbyw6-Q`
- [001-1-measured-portable-qualification-improvements-and-core-ci-regress.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/discovery-performance-ci/001-1-measured-portable-qualification-improvements-and-core-ci-regress.trace.md) — c14n-v2 `1MhkmwY0AVpn8U1h9MnZVUmeUL6Q0FkQjkTffAI2SWI`
- [001-2-additional-portable-archive-qualification-and-discovery-comparis.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/discovery-performance-ci/001-2-additional-portable-archive-qualification-and-discovery-comparis.trace.md) — c14n-v2 `Y_qRyoVTSio0XgwuQOkCBl0dPCVIKhGEnBMyCfOxHY8`
- [001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/discovery-performance-ci/001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md) — c14n-v2 `CJ51zSvZHpqLah73cZyn8ElCuhysyyVifwKO-TJNyDw`
- [001-1-reusable-capability-discovery-regression.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/reusable-capability-discovery/001-1-reusable-capability-discovery-regression.trace.md) — c14n-v2 `WDxg6u1m19Gk0Kom-B1DH4KX9gEosYgoU2JNIRGIqHk`
- [001-2-1-bootstrap-discovery-context-regression.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/reusable-capability-discovery/001-2-1-bootstrap-discovery-context-regression.trace.md) — c14n-v2 `alDvo2psCsvdlwaCTQej7B6yOqka7XL3Z5xcwRxvl7A`
- [001-2-bootstrap-discovery-and-context.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/reusable-capability-discovery/001-2-bootstrap-discovery-and-context.trace.md) — c14n-v2 `QArHxMrnZabBC-wlilqj790d2rdKSPSkkDzxtn1_zYk`
- [001-discover-and-plan-reusable-capabilities.trace.md](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/reusable-capability-discovery/001-discover-and-plan-reusable-capabilities.trace.md) — c14n-v2 `u-9Un4YxQN1p-f1-4WQU9Xq_BoOLCp0VVM5bKHvmDB0`

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-retire-superseded-core-execution-history-at-release-checkpoint.trace.md](../work/release-lineage-reduction/001-retire-superseded-core-execution-history-at-release-checkpoint.trace.md)
  - Value: -UVVI2tcX6ajsd74-A8Oy3RShOuN3dr_dhpwpmhayco

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: j47nqU1nWH5eMZEbQWhochpFLAp1RrEkYNDVUYxknSk