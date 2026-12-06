# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-06 19:15:16
  - Trace: [001-resolve-registered-generation-authority.trace.md](001-resolve-registered-generation-authority.trace.md)
  - Origin:
    - [relative](001-resolve-registered-generation-authority.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-06 19:16:58
  - Authors: Anchor (ChatGPT)
  - Why: Preserve exact consumer red-green, negative controls and final source test results
  - Summary: Generation authority and inherited creation guidance regression
  - Status: ready/local

---

# Generation authority and inherited creation guidance regression

## Supported Claim Or Question

- Supported Claim Or Question: Does shared Core resolve real registered generation authority and present actual unresolved declaration fields, and does exact registered creation guidance expose inherited requirements?
- Evidence Role: Independent exact consumer source reproduction, negative controls, owner-local candidate regression and bootstrap check; not human acceptance.

## Provenance

- Known Source: Sigma screenshot reports `portable.contract.authority.target-schema.unresolved` at Current Schema line 11, Created At 2026-12-06 18:06:44. [Exact SimBlockTower receive definition](https://github.com/Tiinusen/sim-block-tower/blob/310991c0fa5bd7a55d7ac619d95fba9b969eec80/.topics/processes/tiinex-tooling-feedback/001-1-1-1-1-receive.transition.trace.md), verified Git blob `7dd90482a5e945de176f43599e1486419ff49978`, 4797 bytes, SHA-256 `c2da70b86fa4a41f634d66892d2e8dc095daa3c99979e1f9c9785c4174ccafa8`. Core base `1357e6e914c8013cd92ce4efd339c069e4c55701`, Native `8cafc9bf6ecf7c153645af94fda498130ddd5a16`, carried file sets and Git blob identities match observed bases. Prior bootstrap descriptor SHA-256 `ba896b594eca9a26b9d27ab1ce73d4a3ae6d6b4a891fc2e919a004329bbca5d9`, composition `9b5b16439098629cad87a0bcc0df2a9a6ad6cc474bbf124e1882256cedbc0e85`; exact Start and descriptor recovery verified. Linux Node 22.16.0. Forge feedback original SHA-256 `375dff1d4eba6626f472fb01e1298fbd97085f3f8d96d017de4f0f55bdbfdac4` retained externally.
- Preservation Basis: Exact consumer artifact remains at immutable permalink; screenshot and original report retained externally. Candidate source and tests in Core, no additional copied receipts or screenshot bundles in Workspace. Disposable local audit/editor replay, no consumer writes.
- Provenance Limits: Exact single-definition reproduction with registered Native; separate unavailable Parent material in isolated replay was not the reported diagnostic. Candidate local tests, not actual installed Windows extension, npm publication, or full consumer acceptance.

## Evidence Material

- actual-consumer-replay
  - Material: Exact immutable consumer artifact above; baseline [shared validation](https://github.com/Tiinex/core/blob/1357e6e914c8013cd92ce4efd339c069e4c55701/src/validation/validateArtifact.js) and candidate [registered resolver](../../../src/schemas/contract.authority.js), [shared validation](../../../src/validation/validateArtifact.js), [editor assistance](../../../src/tooling/portable/editor/editor.assistance.js).
  - Material Kind: Exact source and red/green local execution.
  - Description: `response` Output Role has Schema Constraint `tiinex.evidence.v1` and Generation Binding `target-schema` at line 53. Evidence creation authority qualifies from registered exact source, revision `9ef3c2caed38152b1948c93cb45c985786660d91`; baseline audit nevertheless reports unresolved authority and editor points to Current Schema line 11, reproducing the user-visible warning. Missing resolver in registry-aware validation/creation paths, plus lost named-field location and generic schema-code anchoring, are distinct defects. Candidate resolves Evidence and Feedback; real Relation without generation authority and unknown schema remain unresolved. Negative diagnostic points at exact Generation Binding field, not Current Schema. No renderer/invocation claim or fallback promotion; supplied-material validator remains explicit. Unique field-line metadata is used; duplicate fields cannot manufacture exact locations.
- guide-regression
  - Material: [Guide/plan projection](../../../src/tooling/portable/schema/schema.guide.js), [structured plan tests](../../../test/portable-schema-guide-structured-inputs.test.mjs).
  - Material Kind: Independently reproduced actual CLI projection and regression.
  - Description: Baseline `schema-guide --schema tiinex.feedback.v1 --task create` includes inherited Signal bindings but lists only Feedback Target, Feedback Received, Disposition and Limits as required sections and only these plus Summary as required inputs. Existing qualified composed creation contract already includes Observed Signal, Source and Interpretation. Guide now uses qualified exact registered composed inputs/sections when selected readable schema bytes match the registered source checksum, without promoting differing readable sources or requiring a renderer. Compiler version advances to 5; incomplete plan missing those three inputs no longer reports ready. Fully populated plan and structured Handoff/Evidence controls pass. A separate create-artifact representative execution qualification for Feedback still reports missing inherited fields; no claim that this guide change creates an ordinary renderer or resolves that separate capability boundary. Continue-from-record has existing qualified Feedback coverage.
- regression-and-runtime
  - Material: [Registered generation regression](../../../test/registered-generation-authority.test.mjs), [Transition Definition creation regression](../../../test/transition-definition-creation.test.mjs), [named declaration projection](../../../src/tooling/portable/schema/named.declarations.js), [contract validation](../../../src/tooling/portable/schema/contract.validate.js), [creation capabilities](../../../src/schemas/creation.capability.js), [creation contracts](../../../src/schemas/creation.contracts.js).
  - Material Kind: Owner-local candidate tests and machine results.
  - Description: New tests cover registered Evidence/Feedback generation and naming, missing/unknown schema negative controls, independent naming, explicit pure validator boundary and duplicate-field location. Correct an old negative test that relied on the false unresolved Evidence authority: genuine unknown schema now provides its negative condition. First complete suite 844 passed/1 skipped/0 failed after authority fix; final complete suite `TIINEX_TEST_NATIVE_ROOT=<qualified-native-root> node --import ./test/helpers/runtime-content.bootstrap.mjs --test --test-concurrency=4 test/*.test.mjs` 845 passed/1 skipped/0 failed (846 tests; 71.0669s). Portable smoke and bootstrap check both exit 0. Bootstrap check embedded-qualified, 352 runtime files, one Native content source, composition `337330a6b631028b199993804bc5f78f0d701c73c85350af5731e63e927fa966`, source Core version 0.1.1 placeholder rather than a release version. No manual operator batch.

## Preservation And Fidelity

- Preservation State: Locally qualified candidate Task and Evidence, actual reproducible source identities and source tests. No changes to SimBlockTower, no raw test bundle in Core.
- Fidelity Notes: Original user screenshot was diagnostic context, not a proof of runtime identity. Exact published artifact located using its creation timestamp and actual output declaration. Distinguish invalid source links from missing registry resolution and diagnostic presentation. Test results are actual local executions; no promise of future release.
- Known Losses: No exact installed Windows runtime replay or real Marketplace acceptance; unrelated unresolved historical Parent findings and unsupported Relation/Role authoring remain. Further Business process reconciliation and any published Native/extension compatibility gates are separate.

## Interpretation Limits

- Does Not Prove: Semantic truth, authorization, applicable execution, actual consumer installation, or full grounding readiness.
- Must Not Be Treated As: An instruction to suppress warnings, guess missing authority, replace arbitrary consumer schemas or publish a forced release.
- Not Yet Used As: A release decision. Review, commit, CI and publication are pending.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-resolve-registered-generation-authority.trace.md](001-resolve-registered-generation-authority.trace.md)
  - Value: 2cr59Qdk-QlnOR1GDF5au77o2R9pnlFol8sMj-T7WtA

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: dxeG1G7AKyzJntHUX9hL_RqC5-KQlNM_OHDQtw3bRPU