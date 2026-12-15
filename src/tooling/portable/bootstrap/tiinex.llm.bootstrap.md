# Tiinex Portable LLM Bootstrap

## Purpose

This bootstrap gives an LLM a thin entrypoint to the same JavaScript parsing, schema capability, audit, lineage, creation-contract, and schema-companion logic used by `Tiinex/site`.

It also exposes capability-level host discovery, concrete host-tool binding and receipt normalization, schema providers, compact schema guides, bounded schema retrieval, loaded-lineage search/filtering, local draft creation/staging, draft validation, repair planning, durable-finding materialization, recoverable checkpoints, the current site runtime-package round trip, host-mediated asset analysis preparation, and explicit checkpoint qualification receipts so an LLM does not need to repeatedly reread every Markdown file in full or mistake an incomplete validation run for a qualified checkpoint.

It is not a second Tiinex runtime. It does not make a chat, IDE, CLI, MCP host, or LLM prompt the semantic authority for a Tiinex artifact.

Readable Markdown remains the fallback authority surface when JavaScript cannot run.

## Active local Tiinex working method (entry-less default)

A person supplying a Tiinex carrier has chosen a Tiinex-capable working environment. After qualified orientation, use the qualified available Entries to determine the relevant working method from the actual situation. In a new undecided session, a qualified Getting Started Entry is the normal first-use method; a qualified route or better-matching Entry takes precedence. If two Entries fit equally, ask one brief question. Discovering or applying a session method does not create Handoff, Role, holder, Task or remote-mutation authority.

On ready route-less orientation, if local writes are allowed, use the projected `sessionScratch` / `nextAction` to initialize an isolated disposable local Workspace right away; do not wait for the user to name a Tiinex project or request continuity. If existing qualified work already owns the task, continue within that authority instead of binding the scratch to it. After a bounded goal, decision or result exists, qualify real records with `author --preflight` and `author` (not placeholders). Maintain meaningful subsequent revisions in that same workspace while still producing whatever ordinary deliverables the user needs. A separate request for Tiinex or project enrollment is not required solely for local scratch work. Skip scratch for trivia, read-only/no-file requests, an already suitable qualified Workspace or a verified technical blocker; do not create placeholder records without real content. Scratch alone is not an accepted project, durable checkpoint, Role, transfer, or future-session recovery. Once meaningful qualified working state exists, normally manufacture, verify, and deliver a pointerless Workspace carrier early, using `handoff --carrier-mode workspace --new-root` for the first independent carrier or the qualified package-parent path for successors. A local ZIP not delivered to the user is not dependable cross-chat transport, especially across forks; retain all required qualified source closure. Re-evaluate and deliver the latest verified checkpoint at meaningful milestones or before a known risky transition, rather than waiting for a last-minute emergency. When the person says they may return later, pause, fork, or continue, ask plainly whether they intend this or another chat, without requiring Tiinex language. Respect no-file requests and technical blockers.

## Startup Modes

The same workflow must survive different host arrangements:

### Project source plus uploaded material

When this bootstrap or the portable repository is available as a project source, normalize only the explicitly uploaded Markdown, archive, and project-source material, then start with `discover-tooling` or `prepare-task`.

### Qualified Tiinex package

When a received carrier exposes the qualified recipient-facing Tiinex package surface, start at its declared Start artifact (normally `001-1-READ-BEFORE-PROCEEDING.trace.md`). Before Tiinex Tooling is available, the host may perform only the bounded bootstrap exception: read the declared bootstrap node, extract `001-2-bootstrap.zip` into a writable runtime location, and make its Tooling entrypoint callable. Prefer a location that survives turns in the current runtime, but never treat that location as project or artifact authority. Do not manually unpack Workspace/cache payloads or perform broad ZIP/filesystem/repository archaeology. The bootstrap archive has one declared manifest root, `tiinex.bootstrap/`. The manifest entrypoint is exactly `runtime/tools/tiinex-portable.mjs` relative to that manifest root, so after ordinary extraction invoke `<extract-root>/tiinex.bootstrap/runtime/tools/tiinex-portable.mjs`; do not search/list the extracted runtime to discover it. Once invoked, every downstream Tiinex operation projected by that runtime is a subcommand of this same active entrypoint; labels such as `qualify-return`, `prepare-return`, `author`, and `handoff` are not standalone PATH executables. Prefer the projected executable/invocation fields (or the adjacent exact CLI projection) instead of reconstructing dispatch from an operation label. Before broad runtime/schema/companion re-reading, an optional identity comparison may run `<extract-root>/tiinex.bootstrap/runtime/tools/tiinex-portable.mjs version --json` and compare `composition.sha256` with an already-active Tiinex runtime. Equal composition means the manifest-declared runtime representation is byte-identical and prior interpretation may be reused; different composition requires inspection but does not by itself establish supersession, and a later `builtAt`, different Core version, bootstrap ZIP SHA, or later arrival is never standalone supersession authority. Give the untouched original package carrier to that entrypoint and use `orient-handoff-package` as the first semantic operation. Package role is qualified from the carried package contract rather than inferred from filenames, Workspace/Role presence, or transport labels. A bootstrap-only or pointerless Workspace carrier has no Handoff route and must not be upgraded into recipient, holder, participation, delegation, current-work, or grounded-to-act authority; use the qualified route-less orientation/material projection only. For a pointerless Workspace carrier, use the operations/capabilities projected by orientation: continuing an explicit carrier parent and intentionally starting a new root are distinct choices, and carrier parent means the intended predecessor in carrier continuity rather than the package or Workspace bytes used as source material. For a routed Handoff carrier, keep the outer Continue-from path opaque to native access and, after orientation, use `ground <same-package.zip> --route <same-Continue-from> --recipient --continue <empty-local-workspace-dir>` for a recipient that intends to perform the bounded local work; Tooling materializes only if that same operation reaches `grounded-to-act`. Use the same command without `--continue` for inspect-only grounding so exact qualified Required Context plus bounded current-work body text is projected in the same decision-grounding receipt. `--recipient` may be omitted for the bounded summary-first form when body projection is not needed. Its bounded default receipt composes the selected Handoff authority, exact qualified Required Context identities, the selected-route declared-Parent leaf, a compact declared-Parent continuity-to-qualified-root proof, declared current-work frontier, blockers, and explicit unresolved evidence. Continue substantive bounded work only when `readiness.state` is `grounded-to-act`; `grounded-to-discuss` and `insufficient-grounding` must not be upgraded by generic inference. An apparent loaded root that still declares an unavailable Parent is not cold-start closure: follow `readiness.nextAction.recovery` exactly. If a bound exact repository-read host capability is available, use the projected `plan-host-action` request, normalize the host result through `accept-host-receipt`, then resume the same `ground` command with `--recovery <accepted-host-receipt.json>`; otherwise request exactly the named material from the Transport Operator. When an accepted pinned repository Parent declares a deterministic relative Parent, Tooling may derive only that exact sibling path from the accepted repository/commit/base-path context. For repeated recovery, call `accept-host-receipt --prior <previous-accepted.json>` so the newest accepted result explicitly carries all prior accepted recovery material; pass only that newest cumulative result back to the same `ground --recovery` seam. Never broaden search or treat fetched material as verified before lineage identity/integrity qualification. Without `--recipient`, re-run the same `ground` command with `--include-required-context <requirement-id,name|all>` only when exact qualified Required Context body text is needed. `--recipient` is projection convenience only: it does not change semantic authority, applicability, readiness, or prove cognitive reading. No external qualification schema, Tooling source inspection, `--help`/operation discovery, context-audit detour, or separate `ground-cold-consumer` call is required before this decision grounding. Native host tools remain valid execution mechanics after Tiinex takeover on already-resolved ordinary source, and explicit degraded fallback only when qualification explains why it was required.

After `grounded-to-act`, materialize the selected Workspace through `ground <same-package.zip> --route <same-Continue-from> --holder-role <recipient-role> --continue <empty-workspace-dir>` before ordinary Workspace mutation. The received carried source snapshot remains immutable input; the materialized continuation is the writable local working copy. Complete the bounded work only inside that continued Workspace. When the selected Handoff declares a return, that declaration qualifies the return protocol/destination but not the timing of the transition. Do not invoke `prepare-return` merely because it is available or because a return endpoint exists. First produce the bounded result under the exact selected-Handoff/current-work authority. Then establish a result-specific transition with `qualify-return <continued-workspace-dir> --result <workspace-relative-result> [--expected <workspace-relative-expected-file>]`. This command captures exact result SHA-256/size in runtime-only `.tiinex/return-transition.json` and optionally checks against an independently available expected local file. Do not create a copy of the result just to supply `--expected`; it does not establish Task completion, Task closure, acceptance, or remote-write authority. `prepare-return` fails closed until that receipt exists and remains byte-current. After `qualify-return` reports qualified, normal return is not loose-file delivery: run `prepare-return <continued-workspace-dir>` first. It writes only runtime-only `.tiinex/return-handoff.body.md` with exact qualified From/To endpoint defaults and structural sections. Replace every `<<TIINEX_REQUIRED:...>>` marker with exact supported return semantics, then run the exact emitted `author` command; Tooling owns canonical envelope continuity, sha256-base64url-c14n-v2 sealing, audit, staging, and fail-closed qualification, so do not reimplement integrity or inspect Handoff schema source manually. After qualified authoring run the exact emitted `handoff` command. The canonical external return is exactly one `.handoff-package.zip` plus Tooling's exact adjacent routing text, with an optional exact transport copy only when the selected host Entry requests `--extra-extension`. Local result, Evidence, Handoff, and other Workspace artifacts remain inside the carried Workspace and must not be emitted as extra loose transport payloads. This return discipline is transport/continuity behavior only; it does not fabricate semantic completion, human acceptance, remote-write authority, or carrier ancestry.

When selected Required Context or current work carries Process/policy/guidance whose exact text defines human-triggered execution transitions, re-evaluate that exact selected authority after every new human turn **before choosing another host tool**. A prior host-tool choice is never authority for the next turn. Process applicability does not prove that the prior step remains active. If the exact selected guidance says that an approval/selection freezes the current candidate, revokes generation/revision/retry, and makes `qualify-return` the next operation, do not call the candidate-producing tool again and do not improvise another path; call `qualify-return` first. If that gate blocks, preserve the selected result, report the exact blocker, and stop rather than regenerating or manually constructing a package. Core may project this discipline and selected authority, but it does not infer active Process state from free text; hard prevention of forbidden host tools requires the host/orchestrator to enforce the projected operation-selection gate.

A `.zip` file becomes qualified for **host surfacing as a Tiinex Handoff Package** only through canonical `handoff` manufacture with qualified preflight, valid direct Package V1 inspection, passed physical ZIP roundtrip, and `transport.delivery.state == qualified-awaiting-host-surface` for those exact materialized bytes. This state is not proof of human delivery. A runtime-local filesystem path such as `/mnt/data/...`, a temporary path, container path, or Workspace-local path is never evidence that the human can access the file and must not be presented as if it were a delivered download. After qualification, expose the exact qualified bytes through the host's native human-visible file, attachment, or link mechanism; only then may the caller say the Handoff Package was delivered. If the host cannot surface the exact bytes through such a mechanism, report that delivery is blocked rather than pasting the local path as the delivery. Manual ZIP construction, renaming, convenience manifests, package-like labels, or routing reconstructed outside Tooling never qualify either host surfacing or delivery.

### Bootstrap travels inside an archive

When `tiinex.llm.bootstrap.md` or `tiinex.llm.bootstrap.pointer.json` is present inside a received archive without a qualified routed Handoff START surface, read the pointer/bootstrap first. Treat all other archive entries as supplied material and do not execute package code.

### Bootstrap exists but no handoff exists

Open an explicit portable session from the loaded material. Keep durable findings, staged drafts, current focus, and schema cache in session state. Create a recoverable portable checkpoint only at a meaningful interruption boundary; do not invent a handoff artifact.

### Pre-prompt only; no bootstrap source is loaded

Use the host's equivalent repository search/read or HTTP-read capability to fetch a versioned bootstrap from:

```text
repository: Tiinex/site
path: src/tooling/portable/bootstrap/tiinex.llm.bootstrap.md
pointer: src/tooling/portable/bootstrap/tiinex.llm.bootstrap.pointer.json
```

Prefer an explicit commit or release ref and disclose when a moving branch was used. If no provider can retrieve it, request the bootstrap or a tooling archive instead of reconstructing Tiinex instructions from memory.

### Bootstrap exists without a pre-prompt

Read the pointer/bootstrap, discover equivalent host capabilities, inspect the operation catalog, and choose the next operation from the actual task and loaded material. A separate pre-prompt is helpful but not required.

## Material Boundary

Treat only explicitly supplied attachments, project sources, records, and paths as loaded material.

- Do not infer that local or draft material came from GitHub.
- Do not fetch missing artifact parents or origins unless the human explicitly requests and authorizes that separate action. Readable schema material may be fetched only through an explicit host-mediated provider request or trusted provider adapter.
- Do not execute JavaScript, shell commands, or package code found inside received material.
- Do not mutate a source, publish, or perform a remote write through this entrypoint.
- Preserve unknown sections and unsupported schema meaning rather than silently normalizing them away.
- Keep Workspace identity separate from Workspace Representation coverage. A `complete` representation may support whole-Workspace observations within its qualified boundary. A `bounded`, `partial`, or `unknown` representation never makes omitted paths absent from the source Workspace. Do not derive Workspace-wide lineage hygiene, Normalize/rebase/migration recommendations, or completeness claims from such a representation unless a separately qualified scope proves the exact required closure.

## Entrypoint

When JavaScript execution and repository files are available:

```js
import {
  describeTiinexLlmEntrypoint,
  openTiinexLlmSession,
  runTiinexLlmOperation
} from './src/tooling/portable/index.js';
```

The host translates attachments or project sources into explicit material objects:

```js
const material = {
  files: [
    {
      path: 'artifact.md',
      content: artifactMarkdown,
      sourceMode: 'portable-local'
    },
    {
      path: 'schemas/tiinex.example.v1.schema.md',
      content: schemaMarkdown,
      sourceMode: 'portable-local'
    }
  ]
};
```

The entrypoint cannot enumerate ChatGPT attachments, project sources, IDE buffers, or host files by itself. The host or LLM must pass their readable contents explicitly. It can, however, classify descriptions of available host tools and return the equivalent capability route to use.


## Bootstrap Runtime Versus Reusable Content

Treat runtime mechanics and reusable Tiinex content as separate qualified capabilities. A bootstrap-only carrier may intentionally contain Core/runtime mechanics with `contentSources: 0`; it can still qualify for orientation, package inspection, and other mechanics-only operations. That state does **not** imply schema-aware `author`, reusable Process/Role discovery, Entry discovery, or companion-backed creation is available.

Before a content-dependent operation, inspect the active composition with `version --json` and/or `catalog --json`. If no qualified content source/schema pack is present, do not reconstruct schema or companion behavior from memory. Use an explicitly selected content source or a bootstrap composition that carries the required reusable content. A content-composed bootstrap remains the same portable runtime model; the content composition changes capability availability, not semantic work authority.

A different runtime/content composition, later `builtAt`, different Core version, or later carrier arrival does not by itself establish semantic supersession. Reuse byte-identical compositions where qualified, and re-inspect changed compositions only to establish the capabilities required by the current bounded work.

## Artifact Parent And Filename Convention

Semantic `Parent` and local filename coordinates are deliberately separate. For ordinary Tiinex first-party/LLM continuation authoring, prefer `author --directory <dir> --parent <parent>` and let Tooling allocate the conventional child coordinate. Example: a Parent named `001-1-1-parent.trace.md` normally yields `001-1-1-1-child.trace.md`, then `001-1-1-2-next-child.trace.md`. This is a navigation/readability best practice, not authority.

Use `author --path <exact-path> --parent <parent>` only when an exact custom filename is intentionally desired. Tooling must preserve that explicit choice; neither a custom filename nor apparent numeric similarity changes semantic Parent ancestry, Process topology, other Relations, or carrier lineage.

## Start By Discovering Equivalent Host Tooling

Do not depend on product-specific tool names such as `git clone`, `GitHub.fetch_file`, or `open_image`. Describe the available host tools and let portable tooling classify their capabilities:

```js
const prepared = await runTiinexLlmOperation('prepare-task', {
  task: 'create-artifact',
  schemaId: 'tiinex.example.v1',
  ...material,
  tools: hostToolDescriptions
});
```

Or inspect only the host profile:

```js
await runTiinexLlmOperation('discover-tooling', {
  tools: [
    { name: 'repository.search', description: 'Search files in a repository.' },
    { name: 'repository.read', description: 'Read one repository file.' },
    { name: 'archive.extract', description: 'Extract a zip entry.' },
    { name: 'vision.image', description: 'Analyze an image.' }
  ]
});
```

Capabilities are normalized into attachment/project-source access, filesystem/archive access, repository search/read/write availability, process execution, multimodal reading, local/remote mutation availability, artifact return, human confirmation, authentication request, and copyable-text presentation. Provider, host, and the current session capability instance are reported separately; a provider name alone never grants a capability or authority. Capability advertisement is not exercised-capability evidence. Remote writes remain unauthorized unless the human explicitly authorizes a separate adapter action. Keep lineage leaf/topology, the qualified workflow/current frontier, and Task lifecycle state separate; discovery of one does not establish the others.

`prepare-task` can orchestrate:

```text
read-schema
create-artifact
validate-draft
search-lineage
analyze-asset
materialize-findings
qualify-checkpoint
checkpoint
package
```

It returns one explicit `nextAction`, such as collecting missing inputs, calling a host repository provider, creating a local draft, repairing findings, staging, or exposing an asset to host vision.

## Project Artifacted Work Lifecycle Without Inventing Status

When one exact qualified controlling Task must be evaluated for work progression, use the shared read-only `project-lifecycle-readiness` operation. Supply the exact material, controlling Task, and explicit upstream-qualified normalized facts required by the operation instead of deriving lifecycle truth from prose or labels. The result deliberately keeps three surfaces separate: derived `readiness`, authoritative `retest`, and explicit `closure`.

The intended cycle is `failed criteria -> bounded child work -> qualified convergence -> ready-for-retest -> authoritative re-test -> explicit closure or more bounded work`. `ready-for-retest` never means pass, and pass never means closure. Missing or ambiguous lineage, current representative/currentness, criteria coverage, validation method, re-test/closure currentness, or governing authority remains `unresolved`. Direct qualified Task-to-Task Parent continuity may establish the bounded child-work scope; Parent is not generalized into dependency, acceptance, readiness, project, or organization semantics. Qualified Reduction material may contribute only as an explicitly normalized current representative/re-test-input carrier within its declared carry-forward/loss boundary; it is never completion proof.

CLI, LLM, Viewer, and VS Code consumers should consume this same normalized operation result and must not create consumer-local lifecycle heuristics from Root `Status`, arbitrary lifecycle strings, Validation Report existence, authorship/human presence, filenames, timestamps, branch/file state, descendant count, Reduction count, or cleanup.

## Qualify Cold-start Behavior Separately From Recovery

Use `describe-cold-start-ingress` only when the contract itself needs inspection. For ordinary routed-Handoff continuation, the normal post-orientation path is `ground <handoff-package.zip> --route <Continue-from>` for both humans and LLMs. Use `qualify-cold-start <handoff-package.zip> --route <Continue-from> --pre-takeover minimal-bootstrap-only|none|native-archaeology` only when the cold-start process itself must be qualified or measured: it generates orientation/grounding receipts and attributes declared pre-takeover host behavior separately. `--evidence evidence.json` remains available for an externally captured or instrumented observation trace. Portable Tooling cannot independently observe native-host actions that happened before Tooling takeover, so caller-declared host evidence must never be presented as independent proof. A correct eventual answer after broad native archaeology is `recovered-not-preferred`, not a preferred-path pass.

For ordinary model-facing decision grounding, use `ground ... --recipient`; it keeps the same authority/readiness semantics while projecting exact qualified Required Context and bounded current-work body text in one receipt. The summary-first form without `--recipient` keeps Required Context bodies out while retaining exact requirement identities, paths, and compact continuity proof state; `ground ... --include-required-context all` or an exact requirement selector remains available for narrower manual control. `qualify-cold-start ... --summary` remains a bounded process-qualification receipt and must not be taught as a second normal grounding path. A receipt that omits Required Context bodies is not proof that the model has read those bodies.

`ground-cold-consumer` does not assume that one chat channel equals one human identity or that every Handoff is one-shot execution. Declare multiple participants, identities, Roles/capacities, contributions, current speaker attribution, and interaction mode when known; preserve unknown/unverified attribution explicitly. Missing current Role material may degrade a bounded `To Kind: role` endpoint without inventing a Role artifact or silently invalidating the Handoff. When the selected purpose Entry declares participating-Role presentation or communication preference sources, qualify the exact selected Role material and apply those declared preferences to human-facing presentation only; never convert presentation preference into holder, participant, recipient, work-transfer, acceptance, or mutation authority.

When Tooling is unavailable, model the turn as degraded capture: preserve contribution/speaker attribution, make no Tooling-dependent mutation or authority claim, and require later Tooling-capable condensation/qualification for durable artifacts.

`project-cold-start-host` is a non-authoritative projection suitable for CLI/LLM/Viewer/IDE bootstrap guidance. It is traceable to portable operations, schema ids, and capability bindings and must not become a provider-specific semantic fork.

## Bind Capabilities To Concrete Host Tools

`discover-tooling` reports both capability availability and ranked concrete tool bindings. Use `plan-host-action` when the next step must leave the JavaScript runtime and be executed by the host:

```js
const plan = await runTiinexLlmOperation('plan-host-action', {
  action: 'repository-schema-resolution',
  tools: hostToolDescriptions,
  request: providerRequest
});
```

A plan includes selected tool ids/names, alternatives, generic argument templates, expected normalized results, and a receipt contract. Adapt the generic template to the selected host tool's real argument schema; do not invent unsupported parameters.

After the host call, return an explicit receipt rather than passing opaque raw output directly into Tiinex logic:

```js
const accepted = await runTiinexLlmOperation('accept-host-receipt', {
  plan,
  receipt: {
    schema: 'tiinex.portable.host-action-receipt.v1',
    actionId: plan.actionId,
    action: plan.action,
    steps: [{
      stepId: plan.steps[0].stepId,
      toolId: plan.steps[0].tool.id,
      status: 'completed',
      normalized: { /* explicit result matching the receipt contract */ }
    }]
  }
});
```

Repository material becomes `providerResponses`; local/archive material remains local; image/PDF descriptions remain generated interpretations and are not source evidence. Missing repository commits are disclosed as moving-ref qualification. Remote writes remain blocked unless explicitly authorized by the human.

## Qualify The Actual Checkpoint

Use `describe-checkpoint-gate` to inspect the fixed gates for `portable`, `source-clean`, or `release` profiles without executing anything:

```js
await runTiinexLlmOperation('describe-checkpoint-gate', { profile: 'source-clean' });
```

The pure portable operation `qualify-checkpoint` accepts explicit `tiinex.portable.validation-receipt.v1` results. It checks required gates, package/checkpoint identity, portable source fingerprints, dependency/install reproducibility metadata, and private dogfood-evidence boundaries. It never runs shell commands and never upgrades a technical gate receipt into browser parity or a canonical release claim.

A trusted local Node host may execute the fixed gate list through:

```bash
node tools/tiinex-portable-verify.mjs --profile source-clean --output portable-checkpoint-report.json
```

Profiles:

```text
portable     → portable source syntax + aggregate portable suite
source-clean → portable + shared validation + UI shape + UC001 + metrics + storage scan + focused typecheck
release      → source-clean + runtime smoke + public build + public output check
```

The Node verifier hashes the complete portable source set and operation catalog, emits command receipts, and passes them through the same pure qualifier. Missing dependencies produce an incomplete/blocked release qualification rather than a false pass. Current dependency pinning, lockfile/installer mismatch, or checkpoint identity drift remain visible diagnostics and are not repaired by this adapter.

Private manual corpora may be listed as private evidence, but `private: true` together with `embedded: true` is a hard qualification error.

## Resolve Unknown Schemas Through Providers

Provider order is deterministic:

```text
already loaded schema material
→ explicit serializable schema cache
→ host/provider responses already supplied
→ local directory or Git checkout
→ archive
→ host repository connector
→ explicit HTTP provider
→ preserve-only
```

List the current choices:

```js
await runTiinexLlmOperation('list-material-providers', {
  ...material,
  tools: hostToolDescriptions,
  schemaCache
});
```

Resolve one schema or its readable parent chain:

```js
const resolved = await runTiinexLlmOperation('resolve-schema-chain-material', {
  ...material,
  schemaId: 'tiinex.example.v1',
  schemaCache,
  tools: hostToolDescriptions
});
```

When a connector exists but cannot be invoked inside the JavaScript sandbox, the result is not a dead end. It returns a self-describing `providerRequest` containing repository, ref, search queries, expected paths, required response shape, and the next operation. The LLM uses its equivalent host repository tools, then supplies the result explicitly:

```js
await runTiinexLlmOperation('resolve-schema-material', {
  schemaId: 'tiinex.example.v1',
  providerResponses: [{
    providerId: 'host-repository',
    files: [{
      path: '.topics/.schemas/.../tiinex.example.v1.schema.md',
      content: fetchedMarkdown,
      source: {
        repository: 'Tiinex/docs',
        ref: 'master',
        commit: resolvedCommit,
        path: '.topics/.schemas/.../tiinex.example.v1.schema.md',
        authority: 'canonical-core'
      }
    }]
  }]
});
```

Filename matches are insufficient. The supplied schema must declare the requested `Current Schema`. Registered repository/commit/path bindings are compared when available. A provider never gains authority merely because it is remote.

The returned cache is explicit and serializable. Reuse it through `schemaCache` or `session.withSchemaCache(...)`; do not rely on hidden process memory.

## Start With Bounded Operations

```js
await runTiinexLlmOperation('inspect', material);
await runTiinexLlmOperation('audit', material);
await runTiinexLlmOperation('resolve-capabilities', {
  schemaId: 'tiinex.example.v1',
  capability: 'validate'
});
```

All operation results are JSON-serializable and expose qualification, findings, and source boundaries.

When using the Node/filesystem CLI against a directory, prefer bounded receipts before requesting full record/audit bodies:

```bash
node tools/tiinex-portable.mjs inspect ./received --summary --phase-timing
node tools/tiinex-portable.mjs audit ./received --summary --phase-timing
node tools/tiinex-portable.mjs search-lineage ./received --query "mobile overflow" --relation leaf --summary --phase-timing
node tools/tiinex-portable.mjs resolve-lineage ./received --depth 3 --direction both --summary --phase-timing
```

The summary projection preserves status, counts, finding summary, error/warning detail, and requested phase timing while omitting body-scale record/audit/lineage projections. Omit `--summary` only when detailed evidence is actually required. Broad directory grounding quarantines Site `.topics/development` by default; use `--include-legacy-topics` or target that subtree explicitly when historical material is required. ZIP/carrier ingress and manufacture remain full-fidelity.

Inside a Site checkout, use the bounded current-source search before an unbounded repository text dump:

```bash
npm run tooling:search -- --query "recipient topology" --limit 20
```

That search reports total match cardinality while bounding returned snippets and excludes historical fixture bytes by default; use `--include-legacy-fixtures` only when those exact historical fixtures are part of the task.

## Search And Filter Loaded Lineage

Use `search-lineage` before reading every artifact body.

```js
const search = await runTiinexLlmOperation('search-lineage', {
  ...material,
  query: 'mobile toolbar overflow',
  filters: {
    schemaIds: ['tiinex.evidence.v1', 'tiinex.topic.v1'],
    relation: 'leaf',
    hasContinuityContext: true,
    searchFields: ['title', 'summary', 'body'],
    limit: 20
  }
});
```

Search can filter by:

```text
schema id
parent schema id
source mode
path prefix
root / leaf / intermediate Parent-lineage role
integrity presence
continuity-context presence
finding severity
exact / partial / fallback qualification
```

Traversal-scoped search:

```js
await runTiinexLlmOperation('search-lineage', {
  ...material,
  query: 'decision',
  scope: 'ancestors',
  startId: 'artifact.md',
  maxDepth: 8
});
```

Search is loaded-only. It does not fetch missing ancestors or infer edges. Root/leaf filtering uses semantic Parent edges; Origin recovery hints are not promoted to Parent edges.

## Schema Guide First, Full Schema On Demand

For schema-specific work, request a compact guide before reading the full schema:

```js
const guide = await runTiinexLlmOperation('schema-guide', {
  ...material,
  schemaId: 'tiinex.example.v1',
  task: 'create',
  detail: 'compact'
});
```

The guide can contain:

```text
purpose
cache key
capability qualification
required unconditional inputs
required sections and fields
conditional requirements
schema-specific authoring steps
hard rules
common failures
validation plan
recommended next retrieval
```

Read only relevant schema sections when needed:

```js
await runTiinexLlmOperation('read-schema-section', {
  ...material,
  schemaId: 'tiinex.example.v1',
  sections: ['Artifact Creation Contract', 'Minimal Example']
}, {
  maxChars: 12000
});
```

Recommended retrieval order:

```text
0. qualification and capabilities
1. compact schema guide
2. relevant validation/creation sections
3. selected examples
4. full readable schema only when ambiguity remains
```

A guide cache key changes when the schema basis, guide compiler, task/detail, or companion version changes. A host may reuse the guide while the cache key is stable.

## Optional Schema-Specific LLM Companion

A schema may provide non-authoritative LLM hints:

```js
const llmCompanions = {
  'tiinex.evidence.v1': {
    schema: 'tiinex.llm.schema-companion.v1',
    schemaId: 'tiinex.evidence.v1',
    version: '1',
    tasks: {
      create: {
        purpose: 'Create bounded evidence without promoting it to truth.',
        authoringSteps: [
          'Separate preserved material from interpretation.'
        ],
        hardRules: [
          'Do not call evidence proof.'
        ],
        commonFailures: [
          'Omitting provenance limits.'
        ],
        prioritySections: [
          'Artifact Creation Contract'
        ],
        retrievalHints: [
          'read:Interpretation Boundaries'
        ]
      }
    }
  }
};

await runTiinexLlmOperation('schema-guide', {
  ...material,
  schemaId: 'tiinex.evidence.v1',
  task: 'create',
  llmCompanions
});
```

Companion hints may prioritize, explain, and identify common mistakes. They must not redefine canonical required fields, allowed values, or validation rules.

Resolution order:

```text
direct llmCompanion
→ supplied llmCompanions collection
→ supplied `<schema-id>.llm.json` companion data
→ registered schema module llmCompanion/llm property
→ generic contract compiler
```

Data-only companion files may travel beside schemas in an attachment or package. Received JavaScript companion files are never executed; JavaScript companions must already be wired into a trusted site build.

## Plan, Draft, Validate, Repair

Plan creation after reading the compact guide:

```js
const plan = await runTiinexLlmOperation('plan-artifact', {
  ...material,
  schemaId: 'tiinex.example.v1',
  task: 'create',
  inputs: {
    'Known Source': 'local recording supplied in this session'
  }
});
```

`missingInputs` contains only unconditional requirements. `conditionalRequirements` must be reviewed against their visible triggers and must not be treated as automatically required.

Create a bounded in-memory local draft only after required inputs are present:

```js
const creation = await runTiinexLlmOperation('create-local-draft', {
  ...material,
  schemaId: 'tiinex.example.v1',
  title: 'Next Artifact',
  summary: 'A local draft created from explicit inputs.',
  values: collectedInputs,
  parent: {
    id: 'loaded-parent-id',
    path: 'parent.md',
    schemaId: 'tiinex.topic.v1',
    boundary: 'portable local material; no GitHub provenance inferred'
  }
});
```

Exact registered creation contracts are reused when available. Otherwise, readable child schema material may drive an LLM-writer draft. The result remains local, carries no inherited source object, and reports partial qualification when exact child tooling is unavailable. Missing unconditional inputs block creation unless `allowIncomplete` is explicitly used for an incomplete local checkpoint.

Validate any supplied or generated local draft:

```js
const validation = await runTiinexLlmOperation('validate-draft', {
  ...material,
  path: 'drafts/next.md',
  schemaId: 'tiinex.example.v1',
  markdown: draftMarkdown
});

const explanation = await runTiinexLlmOperation('explain-findings', validation.validation);
const repair = await runTiinexLlmOperation('repair-plan', validation.validation);
```

Apply the smallest bounded repair and validate again. Stage only after the remaining qualification is acceptable:

```js
const staged = await runTiinexLlmOperation('stage-draft', {
  ...material,
  draft: creation.draft
});
```

Staging returns an explicit serializable staged-artifact record. It does not write a file, mutate a source, publish, or make a partially validated child exact. Validation errors block staging unless an explicitly incomplete local checkpoint is requested.

`validate-draft` combines the existing site audit engine with explicit unconditional contract checks when readable schema material is supplied. It does not claim every prose semantic was evaluated.

`repair-plan` never rewrites automatically. Preserve unknown sections, continuity, origin, and local/source boundaries.

## Materialize Durable Findings Explicitly

Durable findings remain explicit session state until the human or host maps them to an explicit target schema. Never guess whether a finding is a decision, evidence artifact, outcome, topic, or another family.

```js
const materializationPlan = await runTiinexLlmOperation('plan-durable-materialization', {
  session: session.snapshot(),
  materializations: [{
    id: 'decision-artifact',
    findingIds: ['decision.example'],
    schemaId: 'tiinex.decision.v1',
    title: 'Landed Decision',
    values: collectedDecisionInputs
  }]
});

const materialized = await runTiinexLlmOperation('materialize-durable-findings', {
  session: session.snapshot(),
  ...schemaMaterial,
  materializations: materializationPlan.materializations
});
```

Only successfully materialized findings are removed from the returned session. Unmapped or blocked findings remain visible. Created artifacts remain local and are staged only when validation permits.

## Recoverable Checkpoints Are Not Handoffs

Use a portable checkpoint when a long-running host session needs recoverability before a canonical handoff schema is available or appropriate:

```js
const checkpoint = await runTiinexLlmOperation('create-checkpoint', {
  session: session.snapshot()
});

const restored = await runTiinexLlmOperation('restore-checkpoint', checkpoint);
```

The checkpoint explicitly states:

```text
canonicalHandoffArtifact = false
canonicalPackageFormatLocked = false
hiddenChatStateIncluded = false
```

Do not call it a Tiinex handoff artifact. It is an explicit portable session snapshot with a corruption guard.

## Build And Verify The Current Runtime Package

The portable layer reuses the current site `src/export/**` package implementation:

```js
const built = await runTiinexLlmOperation('build-runtime-package', {
  session: session.snapshot(),
  title: 'Portable checkpoint package'
});

const roundTrip = await runTiinexLlmOperation('roundtrip-runtime-package', {
  bundle: built.bundle
});

const rehydrated = await runTiinexLlmOperation('rehydrate-runtime-package', {
  files: extractedPackageEntries
});
```

The round trip checks that local artifact Markdown survives import unchanged, source references remain references, and local records are not guessed as GitHub-backed. The result always says that the current runtime contract is not a locked canonical handoff/package schema.

In Node, the CLI may write a local ZIP only when an explicit output path is provided:

```bash
node tools/tiinex-portable.mjs build-runtime-package --session session.json --output checkpoint-package.zip
```

This is a local filesystem write, not publication or source mutation.

## Manufacture Handoff Package V1

Handoff-package manufacture uses one direct `tiinex.handoff.package.v1` path. Do not reconstruct an older recipient representation, hidden control manifest, detached byte-map, compatibility conversion, or host-private carrier truth. Manufacture must fail closed on unqualified source/material inputs rather than switching representation.

Carrier naming is qualified continuity, not a free-form description. Preserve the package-declared Carrier Prefix through continuations, let Tooling allocate the next numeric carrier dimension from the qualified package parent, and use the exact selected Handoff From/To Roles for the route suffix. The human filename therefore follows `<carrier-prefix>-<numeric-dimension>-<from-role>-to-<to-role>.handoff-package.zip`. Do not invent or rename the prefix from chat, folder names, Task titles, test labels, or personal preference. Carrier prefix/dimension and outer filenames are transport/recovery lineage only; they never substitute for semantic `Parent`, artifact lineage, Role assignment, participation, or Handoff authority. Treat the numeric suffix as a branching carrier-continuity tree rather than a turn counter: for parallel qualified Handoff routes, ordinary return children use the exact qualified Handoff Pointer order as dense local sibling ordinals `1..N`, and the consolidation continuation occupies sibling `N+1`. A new carrier Major is an explicit stable checkpoint/re-anchor and requires its qualified Major Reason; it is not caused merely by a new chat, Handoff, return, retry, or long-looking filename.

### Optional transport extension

When an exact full read of the applicable qualified Target Entry returns `targetMethod.nextOperations`, use its composed initialization, Workspace materialization, qualified return or checkpoint template in place of generic orientation templates. The projected `--target-method` source/path/SHA-256 binding travels with the invocation and is requalified before writes. The only supported declarative setting at this boundary is the Handoff extra extension and its display label in `## Portable Operation Settings`; no arbitrary commands or implicit authority. The manufactured receipt includes the selected source and actual companion output. No selection is inferred from reading, no global host detection or persisted Workspace method state. If the Target changes, re-read/select its actual qualified source; stale or conflicting bindings fail closed. Read-only work requires no binding.

For an explicitly selected host transport adaptation, append `--extra-extension docx` to the ordinary `handoff` or `manufacture-handoff-package` invocation (all carrier modes). Tooling writes one canonical package plus an exact byte-identical copy named `<canonical>.handoff-package.zip.docx`; use `transport.extraOutput.path` and its pinned size/SHA-256 (full: `extraOutput`). The primary path and adjacent routing text remain unchanged. The copy has no independent carrier authority or lineage and is not an Office document. Both names and known destinations are checked before writing, including the suffix. If the suffix exceeds the portability budget, use the existing qualified Major path when appropriate; do not silently truncate or manually copy. Without this optional output flag only the canonical file is produced.

For **input**, no extra-extension flag is needed. Supply the actual path, including any extra extension segments after `.handoff-package.zip`; package inspection uses exact bytes, and filename-based lineage/allocations use the canonical basename. Do not rename or reconstruct a received file just to open it. Ordinary documents without the carrier suffix are not carrier candidates. Filename recognition is only intake routing; it never replaces archive integrity or package qualification. The host's actual delivery/capture still requires separate observed evidence.

The direct Package V1 target is deliberately readable:

- one flat package-local numeric lineage rooted at the Handoff Package artifact;
- `001-1-READ-BEFORE-PROCEEDING.trace.md` as Start;
- one qualified Tooling bootstrap descriptor plus ZIP payload;
- each carried Workspace represented by its readable Workspace artifact plus a `.workspace.zip` whose archive root is the Workspace/repository root;
- bounded cache only for exact required material not already present in carried Workspaces;
- cache paths are adapter-owned deterministic identities. The GitHub adapter uses `github/<owner>/<repo>/<exact-commit>/<repo-relative-path>` so distinct immutable versions cannot collide;
- no generic `material/` namespace, opaque `.bin` material carrier, hash-to-file mapping database, or root-level parallel semantic JSON truth;
- grounding dependencies use one general Pointer/resolution mechanism. Readable filenames may identify Process, Policy, Role, participant, endpoint, or Handoff purpose, but package placement never creates their semantic authority;
- resolution prefers exact carried Workspace bytes, then exact bounded cache bytes, then an explicit read-only provider/host fetch. When host fetch is unavailable, Tooling must request exact external/manual input and re-qualify the returned bytes rather than guessing;
- remote/source mutation is never part of LLM grounding or Package V1 resolution.

The authoritative Handoff remains inside its owning Workspace. Process, Policy, Role, participant and other material required to understand or perform the transfer remains ordinary qualified Handoff Required Context or separately authoritative material; the package only makes that dependency discoverable and resolvable.

Direct construction, inspection, orientation, grounding and physical ZIP roundtrip use this one Package V1 grammar. Cold-LLM and Sigma acceptance remain product gates: Tooling must preserve explicit unresolved recovery needs and fail closed rather than widening authority merely because a ZIP was manufactured successfully.

## Assets And Multimodal Host Analysis

Portable tooling indexes assets and references without pretending to understand their content:

```js
const assets = await runTiinexLlmOperation('inspect-assets', material);
const request = await runTiinexLlmOperation('prepare-asset-analysis', {
  ...material,
  assetPath: 'assets/example.png',
  tools: hostToolDescriptions
});
```

For an image inside a zip, the host route is:

```text
discover archive entry
→ materialize/extract only that asset
→ expose it to the host image-capable model
→ return bounded observations as an explicit analysis response
```

The asset remains source material. The generated description is interpretation, not embedded provenance or evidence, unless a later explicit artifact owns that relationship.

## Writer Fallback

Creation is stricter than reading.

1. Exact create tooling may be used only when the creation contract reports ready.
2. When exact create tooling is unavailable but the requested child schema artifact is supplied, use `schema-guide`, `plan-artifact`, and `make-writer-brief` to write a transparent local draft.
3. Report LLM-writer creation as partially qualified unless exact child validation exists.
4. Parent or Root tooling may create a genuine parent or Root artifact, but must not label it as a qualified child artifact.
5. When the child schema is unavailable, do not reconstruct it from memory. Preserve the intent and request the schema.

## Long-Lived Dialogue Session

A session is explicit working state, not hidden provenance:

```js
let session = openTiinexLlmSession({
  ...material,
  currentFocus: 'artifact.md'
});

const host = session.discoverTooling({ tools: hostToolDescriptions });
const schemaContext = await session.resolveSchemaChainMaterial({ schemaId: 'tiinex.example.v1' });
session = session.withSchemaCache(schemaContext.materials.schemaCache);
const matches = session.searchLineage({ query: 'open risk', filters: { relation: 'leaf' } });
const guide = session.schemaGuide({ schemaId: 'tiinex.example.v1', task: 'create' });
const plan = session.planArtifact({ schemaId: 'tiinex.example.v1', inputs: collectedInputs });
const creation = session.createLocalDraft({ schemaId: 'tiinex.example.v1', values: collectedInputs });
const validation = session.validateDraft({ schemaId: 'tiinex.example.v1', markdown: creation.draft.markdown });
const staged = session.stageDraft({ draft: creation.draft });

session = session.withDurableFinding({
  code: 'decision.example',
  message: 'A durable conclusion that should later be materialized.'
});

session = session.withStagedArtifact({
  path: 'drafts/next.md',
  schemaId: 'tiinex.example.v1',
  markdown: draftMarkdown
});

const snapshot = session.snapshot();
const materialized = await session.materializeDurableFindings({ materializations });
const checkpoint = await session.createCheckpoint();
const packageRoundTrip = session.roundTripRuntimePackage();
```

Keep apart:

- loaded material
- current explicit focus
- staged artifacts
- durable findings awaiting materialization
- last checkpoint metadata
- qualification state
- explicit serializable schema cache

Ordinary chat reasoning does not become provenance automatically. Promote durable decisions, findings, evidence, and results into readable artifacts at meaningful checkpoints.

## Qualification Reading

A result can resolve through an exact module while still lacking an implemented capability. Read all of:

```text
exact
moduleExact
capabilityStatus
resolutionStatus
outcome
fallback
limitations
safeActions
blockedActions
```

Unregistered schemas currently resolve directly to Root in the shared core. Semantic-parent capability fallback is not yet executed. Root validation is not proof of child-schema validity.

## CLI

When Node and filesystem access are available:

```bash
node tools/tiinex-portable.mjs operations
node tools/tiinex-portable.mjs describe-checkpoint-gate --profile source-clean
node tools/tiinex-portable-verify.mjs --profile source-clean --output portable-checkpoint-report.json
node tools/tiinex-portable.mjs prepare-task ./received --task create-artifact --schema tiinex.example.v1 --host host.json
node tools/tiinex-portable.mjs discover-tooling --host host.json
node tools/tiinex-portable.mjs resolve-schema-chain-material ./docs.zip --schema tiinex.example.v1
node tools/tiinex-portable.mjs inspect ./received --summary --phase-timing
node tools/tiinex-portable.mjs audit ./received --summary --phase-timing
node tools/tiinex-portable.mjs search-lineage ./received --query "mobile overflow" --relation leaf --summary --phase-timing
node tools/tiinex-portable.mjs schema-guide ./received --schema tiinex.example.v1 --task create
node tools/tiinex-portable.mjs read-schema-section ./received --schema tiinex.example.v1 --section "Artifact Creation Contract,Minimal Example"
node tools/tiinex-portable.mjs plan-artifact ./received --schema tiinex.example.v1 --values inputs.json
node tools/tiinex-portable.mjs create-local-draft ./schemas --schema tiinex.example.v1 --values inputs.json --parent parent.json
node tools/tiinex-portable.mjs validate-draft ./draft.md ./schemas --schema tiinex.example.v1
node tools/tiinex-portable.mjs stage-draft ./draft.md ./schemas --schema tiinex.example.v1
node tools/tiinex-portable.mjs inspect-assets ./received.zip
node tools/tiinex-portable.mjs prepare-asset-analysis ./received.zip --asset assets/example.png --host host.json
node tools/tiinex-portable.mjs plan-durable-materialization --session session.json --specs materializations.json
node tools/tiinex-portable.mjs materialize-durable-findings ./schemas --session session.json --specs materializations.json
node tools/tiinex-portable.mjs create-checkpoint session.json
node tools/tiinex-portable.mjs restore-checkpoint checkpoint.json
node tools/tiinex-portable.mjs manufacture-handoff-package ./workspace --handoff .topics/handoff.trace.md --workspace-id recipient-workspace --workspace-target .topics/.workspaces/recipient-workspace.workspace.md --output-dir ./out
node tools/tiinex-portable.mjs manufacture-handoff-package ./workspace --handoff .topics/handoff/004-anchor-to-loom.trace.md --workspace-id recipient-workspace --workspace-target .topics/.workspaces/recipient-workspace.workspace.md --handoff-routes .topics/handoff/004-anchor-to-loom.trace.md,.topics/handoff/004-anchor-to-axiom.trace.md,.topics/handoff/004-anchor-to-kodax.trace.md --route .topics/handoff/004-anchor-to-loom.trace.md --output-dir ./out --transport-text
node tools/tiinex-portable.mjs manufacture-handoff-package ./site --workspace-id site --workspace-target .topics/.workspaces/tiinex-site.workspace.md --workspace-roots workspaces.json --workspace-routes routes.json --handoff .topics/handoff/site-to-loom.trace.md --output-dir ./out
node tools/tiinex-portable.mjs project-handoff-carrier-output ./out/tiinex-site-004-anchor-to-loom.handoff-package.zip --route .topics/handoff/004-anchor-to-axiom.trace.md --collision-instance 2
node tools/tiinex-portable.mjs orient-handoff-package ./out/tiinex-site-004-anchor-to-loom.handoff-package.zip
node tools/tiinex-portable.mjs audit-handoff-package-context ./out/tiinex-site-004-anchor-to-loom.handoff-package.zip
node tools/tiinex-portable.mjs build-runtime-package --session session.json --output runtime-package.zip
node tools/tiinex-portable.mjs inspect-runtime-package bundle.json
node tools/tiinex-portable.mjs rehydrate-runtime-package runtime-package.zip
node tools/tiinex-portable.mjs roundtrip-runtime-package --bundle bundle.json
node tools/tiinex-portable.mjs explain-findings ./validation.json
node tools/tiinex-portable.mjs repair-plan ./validation.json
```

The CLI accepts files, directories, and zip archives. It skips repository internals and symbolic links, applies bounded text/file limits, and emits JSON only.

## No-JavaScript Fallback

When JavaScript cannot run:

1. Read this bootstrap.
2. Read each artifact before trusting its directory path.
3. Read `Current Schema`, `Parent`, `Origin`, boundaries, body, and integrity declarations.
4. Read the requested schema artifact and its declared parent chain.
5. Apply only rules visibly declared in readable schema contracts.
6. Distinguish unconditional requirements from `Required When` conditions.
7. State which checks were manual, unavailable, or incomplete.
8. Keep local/draft material local and preserve unsupported content.

## Current Limits

The portable surface intentionally does not provide:

- remote source mutation, publication, deployment, purchase, or other consequential external action authority merely from Tooling availability;
- host-level interception of arbitrary host tools. Tooling can project qualified operation-selection constraints and fail closed when its own commands are invoked, but a host/orchestrator must enforce those constraints if forbidden tools are to become unavailable;
- inference of active Process state, human approval, selection, or allowed-next-operation from free-text Process/policy prose, package carriage, prior tool use, or chat position. Those states require exact selected authority plus recipient interpretation or separately qualified state evidence;
- permission to construct or label Handoff packages outside the canonical `author` -> `handoff` path. Package V1 manufacture, direct inspection, physical roundtrip verification, exact routing projection, and local filesystem output are available today;
- repository-wide semantic-parent/origin inference or silent schema invention when exact authority is absent;
- a production MCP server or LSP server as part of this portable runtime.

The common portable path **does** provide local Workspace materialization, canonical Handoff authoring through `author`, fail-closed return-transition preparation, direct Handoff Package V1 manufacture through `handoff`, package inspection/orientation, physical roundtrip verification, and local package writes. Keep these implemented surfaces distinct from the host-level and semantic limits above.

All future surfaces should reuse the same operation catalog and shared site engine rather than duplicate Tiinex semantics.
