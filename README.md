# @tiinex/core

`@tiinex/core` is the shared host-neutral implementation core behind Tiinex consumers.
It implements portable artifact interpretation, schema/runtime contracts, validation,
lineage, continuity, grounding, Handoff/package mechanics, deterministic projections,
and companion-resource resolution without assigning canonical semantic authority to a
UI host or repository location.

Canonical schema meaning remains in Tiinex Docs. Core implements those contracts.
Business retains organizational prioritization and human gates. Site, VS Code, Chrome,
CLI and other consumers are hosts rather than independent semantic engines.

## Public boundaries

- `@tiinex/core` / `@tiinex/core/browser` — browser-safe data projection and companion-resource contracts.
- `@tiinex/core/node` — the browser-safe surface plus portable Tooling for Node hosts.

The browser entrypoint does not import Node built-ins. Package consumers must not import
undocumented internal paths.

## Ordinary authoring and reviewed local revision

Use `catalog --brief --json --query <term>` for discovery and `schema-guide --schema <schema-id> --task create --brief` for a selected contract. The brief guide retains all operative fields, including inherited requirements and findings; use `--full` to recover the repeated full factory descriptor. `--compact` alone is formatting, not a reduced projection. Schema selection and semantic ownership remain caller decisions.

For a body-only revision of an existing qualified local trace, use `author <workspace> --path <existing-path> --body <body.md> --overwrite --preflight`. Omitting `--schema` on this exact overwrite path retains the declared schema, metadata, Parent witness and the separate working continuation. The selected runtime schema must match; it is not an implicit migration. After reviewing actual meaning, use `revisionContinuation.apply` (bound exact before/after hashes), or fill the deliberately incomplete `reviewTemplate` and use `revisionContinuation.applyReviewed` when a loaded Parent closure is affected. Unresolved local scope, stale input, or unreviewed descendants block the short apply. For intentional metadata, Parent or schema changes use the explicit `--schema` authoring path. The receipt exposes bounded local Parent impact. If `revisionImpact.closureReview` is available, review the actual changed meaning and every listed descendant. Supply `--full` if the list is truncated. `--revision-review <review.json>` can bind exact individual rows, or an exact `planSha256` and groups of explicit `paths` sharing a genuinely reviewed `semanticDisposition`, `semanticAuthority`, and `reason`. Every listed descendant must be accounted for once; no wildcard or implicit approval. Re-run the same author invocation without `--preflight` only after the actual local review and authority are established. The existing journaled author transaction publishes the focus and qualified footer-only descendant replacements together (and continuation state for ordinary authoring; the short body revision preserves it); stale scope, drift, existing unhealthy branches and unqualified replacement sets are rejected. Tooling does not prove that the caller's semantic decision is true or authorized. Re-inspect actual lineage before delivery; external and ordinary-reference semantic dependencies remain outside this bounded Parent projection. An ordinary overwrite without explicit review still never rewrites descendants. Existing creation time is preserved by default; no existing path is renamed to improve its slug.

Where an independently useful asset and its semantic artifact belong together, a convenient optional convention is to choose a collision-free dimension, place the intended assets first (for example `001-3-measurement.json` and `001-3-image-1.png`), then qualify and author `001-3-observation.trace.md` with relative references. The artifact supplies the meaning and scope of the assets. The filename prefix does not establish Parent or authority. Keep acquisition copies and unnecessary redundant material outside the intended deliverable. This is not a universal placement or schema rule.

### Value-preserving local maintenance

When an existing owner already retains the intended value, prefer a smaller
representation to another artifact or a redundant archival receipt. Use
`maintain <workspace> --remove <redundant-trace> --keep <retained-trace> --preflight`
(or `--reason <why-no-intended-value-is-lost>` when no owner needs to retain it).
Follow the exact projected apply, or use explicit `--apply` to qualify and apply
the current requested change in one operation. For combined body revisions,
Parent decisions, reviewed unchanged descendants and removals, see `maintain
--help` for the transient change-set form. No mandatory new artifact, status
change or Git operation. Actual intended loss of valuable historical detail is
a separate Reduction decision; consolidation preserving value is not that loss.
The local overlay checks supported text, qualified traces, actual Parent closure,
known references and the working continuation before the recoverable commit.
It does not prove semantic equivalence, dynamic/binary dependencies, external
Workspace currentness or complete delivery readiness. The actor owns the
meaning; a removed working frontier is cleared unless explicitly replaced.
Existing immutable external references are not rewritten. If interrupted, use
the existing `recover-lineage-maintenance --workspace-id common-author
--workspace-root <workspace>` recovery route before authoring or manufacture.

### Retire valuable but obsolete work context

For a real Reduction, use `reduction-preflight <workspace> --retire-lineage
<finished-root> --recovery-carrier <exact-source.zip> --workspace-id <id>`
(or `--candidates` for an explicit subset). The read-only plan projects exact
source member identities and historical Parent spans, not a completion decision.
Use the projected authoring route to retain meaningful Carry-Forward State,
Loss And Uncertainty and Validation; complete actual currentness/disposition
review and surviving Parent/reference choices in the transient request. Then
use projected `maintain` preflight/apply with the qualified Reduction and source
carrier. For a Reduction of earlier Reductions, repeat `--recovery-carrier` for
each required exact historical carrier; the actual pre-delete checkpoint is
qualified from the declared removed members and local preimages, not argument order. A whole independent root requires an explicit qualified surviving
representation, not an invented historical Parent. The same transaction removes
the selected material and clears or updates the working hint. Keep the exact
source carriers outside the mutable Workspace. `reduction-preflight <workspace>
--reduction <retained-trace> --view retained` consumes the local carry-forward
and loss without loading historical bytes; it identifies direct recovery dependencies
without certifying them or claiming all transitive sources have been discovered. `reduction-preflight <workspace>
--reduction <retained-trace> --recovery-carrier <exact-source.zip> --workspace-id
<id>` projects active context and exact historical member reads after apply.
The local mode binds a single exact pre-delete checkpoint and independently
verified historical snapshots of that Workspace. Repeat the carrier option for
nested historical sources. Existing adapter-neutral Git proof qualification is
not a Git-backed apply. Neither
status, mere source syntax nor a declared loss establishes deletion authority.

## Companion resources

Companion lookup is provider-oriented. Artifact-local Workspace material, deployment
overrides, Verse package defaults and lower-level defaults can participate without
making physical repository placement semantic authority. Specificity is resolved before
provider precedence; unresolved same-level single-value conflicts fail closed.

## Layout

Source paths intentionally follow the same `src/...` conventions used by other Tiinex
repositories where the concepts match. npm distribution preserves this source layout
rather than inventing a second directory vocabulary.

## Current implementation frontier

`@tiinex/core` is a published package boundary; package publication does not by itself establish browser/product acceptance or semantic authority. App/Site/Verse integration remains separately qualified by those consumers.

The explicit package export map exposes the shared module paths used by App. These preserve the mirrored layout, not a second implementation. `tools/tiinex-portable.mjs` remains a transitional compatibility entrypoint while dedicated CLI/Interop hosts are stabilized. See [`docs/ARCHITECTURE-BOUNDARIES.md`](docs/ARCHITECTURE-BOUNDARIES.md) for the carrier-bootstrap, schema-material and external-Interop split.

### Optional Handoff Package transport copies

Append `--extra-extension docx` to an otherwise qualified `handoff` or `manufacture-handoff-package` invocation (including `--carrier-mode workspace` and `--carrier-mode bootstrap`). For example, with an already qualified continuation:

```sh
node tools/tiinex-portable.mjs handoff ./workspace --output-dir ./out --extra-extension docx
node tools/tiinex-portable.mjs orient ./out/tiinex-001-1.handoff-package.zip.docx
```

The optional output argument creates one canonical `.handoff-package.zip` and a byte-identical transport copy with the extra extension appended. It is not a document conversion or a second carrier; both destinations must fit the portable output budget, and a known divergent existing destination blocks the combined write. The default CLI receipt includes `transport.extraOutput` (full: `extraOutput`) with the copy's actual path, byte count and SHA-256, equal to the primary receipt. `transport.extraExtension` projects the proposed copy before output. Ordinary manufacture without the flag is unchanged. For the bootstrap convenience command, use `npm run bootstrap:carrier -- --output-dir ./out --extra-extension docx`.

For initial orientation, `orient <received-carrier> --brief --compact` retains all qualification and navigation decisions and the exact executable/args invocations while omitting redundant shell strings and whitespace. Use the ordinary `orient` projection for both representations, or `--full` for complete diagnostics. A brief receipt is not a weaker qualification; do not dump full receipts into a response just to demonstrate grounding.

A qualified Target Entry may declare the supported output adaptation under `## Portable Operation Settings`, with exactly `- Handoff Extra Extension: <extension>` and `- Handoff Extra Extension Link Label: <plain label>`. Its full exact `read-content` receipt projects `targetMethod.nextOperations`. If the Target actually applies, use these existing operation alternatives instead of generic orientation templates. The projected `--target-method <source-id>::<artifact-path>#sha256=<exact-source-sha256>` is accepted by `init-workspace`, `materialize-carried-workspace`, `qualify-return`, `prepare-return` and manufacture; it is requalified against the selected runtime's current qualified Target. Both checkpoint projections retain it and the derived `--extra-extension`; manufacture derives the extension even if the redundant flag is omitted, rejects conflicts, and exposes the bound source and link label in the transport receipt. Explicitly selected content-root flags are preserved in composed operations. No host auto-detection, method activation sidecar, arbitrary command execution, or inferred authority. A plain unbound manufacture remains generic; changing the target requires selecting its actual current source.

Read operations recognize safe extra extension segments after `.handoff-package.zip` dynamically. Use the actual path; no input flag or rename is required. Only logical transport naming strips the suffix; ZIP/package verification reads the real file. Normal `.docx` files are not treated as carriers. Identical co-located aliases observed by the Node input loader are deduplicated; divergent bytes at the same observed canonical coordinate fail closed. Explicit historical recovery sets still require one unambiguous source per canonical filename. These are local byte guarantees, not proof of a host preview, download or human delivery. Host integrations can use `@tiinex/core/tooling/portable/handoff/carrierTransportFilename.js` for the shared filename recognition helper.


Application data is a declared-data projection: parsing and exact reference resolution are not schema validation, integrity verification or authority qualification. Missing Parent evidence remains unresolved. Companion byte access belongs to registered host readers, not automatic filesystem or network permissions.


## npm release frontier

Master-only automatic versioning/publication is implemented through the Core Node release helper. See `docs/NPM-PUBLISH.md`. OIDC/Trusted Publisher configuration is an external repository/package setting and remains separate from source qualification.

## Host-independent Move/Rebase tooling (source milestone)

The installed `@tiinex/core` tarball exposes **manual CLI projection and Apply** independently of VS Code:

```sh
node node_modules/@tiinex/core/tools/tiinex-portable.mjs project-lineage-maintenance --request ./request.json > ./projection.json
# Inspect the exact `plan` object, then save it separately as plan.json:
node node_modules/@tiinex/core/tools/tiinex-portable.mjs apply-lineage-maintenance --plan ./plan.json --workspace-id my-workspace --workspace-root /absolute/target/workspace
```

The self-contained request needs qualified artifact `materials`, `representationCoverage: "complete"` and an explicit scoped `operation`. To move same-dimension binary companions in one journal use `assetPaths` (complete source-directory inventory), `assetCoverage: "complete"`, `referenceCoverage: "complete"` and `assetMaterials` (strong SHA-256 + fingerprint for every selected asset). The caller is responsible for genuinely complete reference inventory; the tool must never interpret an incomplete reference set as absence. The executable mixed operation now includes **Same + Keep Parent**, qualified same-directory **Prepend/Append + New Parent**, and separate **Prepend/Append + Keep Parent** numeric positioning. Keep Parent preserves the original semantic Parent identity and self digest: Core rebases relative locators and cascades Parent integrity without fabricating new Parent edges. Prepend is restricted to a straight selected chain; it repositions target and target children numerically after the selected last leaf. Append chooses a free numeric child coordinate without renumbering existing siblings. Selected binary assets participate in the same durable transaction only with a complete artifact, asset and reference inventory, strong SHA-256 and a verified fingerprint. Manual independent `project-lineage-maintenance` and `apply-lineage-maintenance` CLI calls test plan/apply/replay/rollback outside VS Code. **Cross-Workspace/Git fallback, incomplete reference-closure proof, or overlapping Parent branches still fail closed**; this is not a complete Move/Rebase UX release.

Core integration tests exercise executable CLI Plan→Apply, exact binary bytes, Parent self integrity and blocked replay; the same CLI was additionally verified from an offline-packed/installed `.tgz` without VS Code.

### Core-owned local reference closure (manual + VS Code)

A safer standalone entrypoint builds the complete *supported local* representation itself rather than trusting an operator-supplied `referenceCoverage: "complete"` assertion:

```sh
node node_modules/@tiinex/core/tools/tiinex-portable.mjs inspect-scoped-move-workspace --request ./request.json > ./inspection.json
# Extract inspection.plan to a JSON file outside the inspected Workspace.
node node_modules/@tiinex/core/tools/tiinex-portable.mjs apply-lineage-maintenance --plan ./plan.json --workspace-id my-workspace --workspace-root /absolute/workspace
```

It inventories files, verifies Tiinex self-integrity, tests real incoming supported Markdown/JS/HTML/CSS/text references, blocks unrewritable edges, fingerprints the whole supported-local Workspace snapshot, and rechecks it before/under transaction locks. Newly written or edited files after preview block Apply instead of silently escaping reference closure. `.git`, `.tiinex`, `node_modules`, runtime-generated references, remote Workspaces and opaque binary metadata remain explicit **out-of-scope** surfaces. Do not label this global or cross-Workspace closure.

### Cross-Workspace Git continuity: qualified evidence before mutation

A sandboxed LLM may not see the source Git history locally but can still have **read-only GitHub connector tools**. Core therefore offers two standalone read-only paths instead of pretending missing local Git means missing history:

```sh
node node_modules/@tiinex/core/tools/tiinex-portable.mjs inspect-cross-workspace-git-source --request ./local-git-request.json
node node_modules/@tiinex/core/tools/tiinex-portable.mjs qualify-cross-workspace-publication --request ./publication-request.json
```

`inspect-cross-workspace-git-source` requires an absolute Git repository Workspace root, full 40-hex commit, and exact `.trace.md` repository-relative path. It reads the exact Git object, verifies UTF-8/Tiinex self digest and checks the `github.com` origin without making any Git mutation. Its result is **candidate**, not published provenance; a Git remote string never proves that the commit was pushed.

`qualify-cross-workspace-publication` takes source/target Workspace IDs, repository, full commit, source path, self-verified Markdown and optional available host tool descriptions. It returns a `repository-read` host-action plan when a read-only connector (GitHub `fetch_file`, `fetch`, or another repository reader) is available. A host/LLM can fulfill the plan and supply the original plan plus an exact normalized host receipt. Core checks action ID, repository, commit, path and SHA-256 of the bytes against the source artifact before emitting an immutable `https://github.com/<owner>/<repo>/blob/<commit>/<path>` locator. If a tool is missing, the response gives alternate read routes rather than guessing. Search snippets, mutable branch URLs, local-only Git objects and unverified provider responses cannot qualify a published permalink.

**Boundary:** This is a *publication-evidence qualification*, not executable cross-Workspace Move/Rebase. Moving across Workspaces still requires joint reference closure, verified destination and an atomic two-Workspace journal. `inspect-scoped-move-workspace` currently returns a blocked cross-Workspace plan with an optional publication-recovery recipe; it does not move files on the strength of a permalink alone. No remote network access or remote mutation is performed by these commands.

### Two-Workspace reference and Git continuity preflight

`node node_modules/@tiinex/core/tools/tiinex-portable.mjs inspect-cross-workspace-continuity --request ./cross-workspace-request.json --compact` scans **two physically present local Workspaces**, compares exact file snapshots, identifies selected descendants/assets, detects inbound references and Parents that must remain accessible, and surfaces a read-only GitHub connector recovery action when an immutable published source can be requested. It **never** returns an Apply-ready Cross-Workspace plan; source/destination identity changes and two-root rollback are not yet qualified. A read-only Git receipt is not publication by itself. Unknown runtime/binary reference schemes and excluded directories remain explicit blockers.

For a previous read-only cross-Workspace inspection, the separately exposed `recheck-cross-workspace-continuity --request ./recheck.json` operation re-fingerprints both physical local roots. Its request is `{ "inspection": <exact previous inspector result>, "sourceWorkspace": {"workspaceId":"...", "workspaceRoot":"/..."}, "targetWorkspace": {"workspaceId":"...", "workspaceRoot":"/..."} }`. A passing snapshot recheck **does not** authorize Apply. Connector repository reads require an accepted exact commit/path/blob receipt, including for each left-behind historical Parent.

### First executable Cross-Workspace two-root transfer (bounded)

The independent Core CLI now exposes a **deliberately narrow** two-root Move/Rebase slice:

```sh
node node_modules/@tiinex/core/tools/tiinex-portable.mjs plan-cross-workspace-standalone --request ./two-roots.json --compact > ./plan-response.json
# Review the ready plan and save its JSON body as plan.json OUTSIDE both roots.
node node_modules/@tiinex/core/tools/tiinex-portable.mjs apply-cross-workspace-standalone --plan ./plan.json --compact
# If a process was interrupted: supply transactionId and both exact Workspace roots.
node node_modules/@tiinex/core/tools/tiinex-portable.mjs recover-cross-workspace-standalone --request ./recovery.json --compact
```

**Only `Alone + Same + Keep Parent`** for one qualified **parentless, reference-free, descendantless `.trace.md`**, without selected assets, is executable. Both physical Workspace reference inventories must qualify; supported incoming links, local source links, non-Tiinex dynamic source formats, and any retained Parent/child/binary selection **block before mutation**. The target artifact is an anchor for choosing a free numeric *sibling* coordinate; it does **not** become a semantic Parent. This is not the full five-scope Move/Rebase operation.

Core re-inspects sources and targets before and after obtaining cooperative locks, checks both Workspace snapshots, writes durable journals to BOTH roots, stages bytes locally, moves the source into its own journaled backup, and promotes the target via a non-overwriting filesystem hardlink. Postconditions verify SHA-256/C14n-v2 and absence of the old source. If interrupted, recovery verifies exact journal identities, lock ownership and original/output bytes before rolling back; unexpected bytes are not overwritten. Because two independent filesystems cannot provide one global filesystem rename, this is a **journaled compensating transaction**, not a claim of instantaneous visibility across Workspaces.

A sandboxed LLM can still pursue the existing read-only GitHub connector publication path for Parents or links excluded from this first executable subset. A connector search/result does not itself authorize Apply; it must deliver qualified commit/path/bytes receipts to the relevant Core verifier. Source/target roots with other dynamic formats, selected PNGs, children, Parent dependencies or incoming links remain **read-only Preview/BLOCK** until general two-root reference rewriting is implemented. No Git remote write occurs.

### Bounded two-Workspace artifact + asset transaction (manual CLI)

`plan-cross-workspace-assets --request <two-workspace-request.json>` produces a read-only plan for **exactly one parentless, reference-free artifact plus 1–16 same-directory, same-dimension assets**. Only `Alone + Assets`, `Same` and `Keep Parent` qualify. It refuses outside readers, other local links, unsupported executable source formats, child artifacts or external Parent dependencies.

`apply-cross-workspace-assets --plan <plan.json>` reconstructs Core's plan independently, locks both Workspaces, binds exact source and transformed SHA-256, stages all artifacts/assets under mirrored journals, then promotes files exclusively (hardlink, no overwrite). `recover-cross-workspace-assets --request <recovery.json>` restores an interrupted uncommitted operation only when each target still matches the exact staging inode. No Git remote write, no invented permalink. Future Parent/children moves require a broader graph transaction.

### Historical Evidence-as-Parent with verified exact schema equivalence

`inspect-historical-schema-source --request <json>` returns a *read-only* GitHub repository-read host action for the **exact immutable** `Current Schema` commit/path declared in the historical parent. A sandboxed LLM can seek a compatible GitHub connector or another accepted repository reader when local `.git` material is absent. A copied URL or synthetic, unauthenticated snippet is not publication proof.

`qualify-historical-evidence-parent --request <json>` then accepts `{ "records": [{ "path": ".topics/...trace.md", "markdown": "..." }], "reference": ".topics/...trace.md", "historicalSchemaSource": { "availableTools": [...], "hostPlan": {...}, "hostReceipt": {...} } }`. The Core owner **revalidates** the original host action/receipt, the pinned commit/path, Git blob SHA and SHA-256 bytes, existing artifact self integrity, local compiled validation material and schema-coherent exact reference authority. If the historic schema bytes equal the trusted registered material **exactly**, it can qualify the historical Parent without rewriting it; the returned `parentRecord` is usable with the existing Core `continue-from-record` authoring path. For an actual different historical schema it remains **BLOCK** pending full exact historical validation or explicitly approved descendant-aware migration. No user Workspace or Git remote is mutated by the qualification step.

This byte-equivalent Evidence continuation has a Core test that creates a real child, reopens it, checks C14n-v2, the original Parent's exact schema locator, and parent integrity. An offline-installed Core CLI test also covers the interface. These test receipts include *synthetic* normalized repository-read responses as fixtures and do **not** assert actual public GitHub publication of those fixture commits.

### Cross-Workspace closed semantic graph, standalone Core CLI

For **a fully contained Parentless root and its actual selected descendants** (and their dimension-owned assets), use:

```sh
node node_modules/@tiinex/core/tools/tiinex-portable.mjs plan-cross-workspace-closed-graph --request ./request.json --compact > ./plan.json
node node_modules/@tiinex/core/tools/tiinex-portable.mjs apply-cross-workspace-closed-graph --plan ./plan.json --compact
# After a proven crash, with the transactionId and both physical roots:
node node_modules/@tiinex/core/tools/tiinex-portable.mjs recover-cross-workspace-closed-graph --request ./recovery.json --compact
```

Only `Self + Leaves → Same → Keep Parent` is currently executable, with 2–24 original-schema-qualified artifacts, at most 64 owned opaque assets, one source directory and two inspected physical local Workspace roots. Each descendant's original Parent reference, Origin, creation identity and declared Parent integrity must agree with the actual original Parent; all moved local links and Parent integrity are rebound and each artifact C14n-v2 is re-sealed topologically. Preview is blocked for outside Parents, incoming readers, invalid dynamic reference sources, missing schema authority, unsound origin/byte-digests or target collisions. Apply uses the same mirrored two-root durable Core bundle journal, verifies exact bytes and refuses overwriting existing targets. A **real process crash** after file promotion can be recovered by the direct CLI using exact transaction journals, not by guessing which files to delete. This does **not** prove reader closure in unknown third Workspaces, automatic Git permalink migration, general Branch/Tree, Prepend/Append or an instantaneous cross-filesystem atomic rename.

### Evidence historical Current Schema

`inspect-historical-schema-source` and `qualify-historical-evidence-parent` offer read-only exact pinned GitHub provider-read recovery. Only a host-accepted commit/path/material receipt which proves historical schema bytes **identical** to the qualified registered local schema can let an unchanged historical Evidence artifact become a native Parent. A genuinely different historical version remains **BLOCKED** until qualified historical validation or explicitly reviewed descendant-aware migration. Do not rewrite a pinned Current Schema merely to placate the latest auditor. These read-only actions are independent of VS Code and usable with connected read-only GitHub tools.

### Cross-Workspace reference-closure input formats

Before an executable two-root Move/Rebase plan can be produced, Core's **shared**
`inspectPortableCrossWorkspaceContinuity` scan searches incoming references to
selected `.trace.md` artifacts **and ordinary binary assets** in both physically
supplied Workspaces. It recognizes regular Markdown links, Markdown reference
*definitions* (`[name]: path`), HTML `src`/`href` (quoted or unquoted), CSS
`url(...)`, explicitly Workspace-qualified paths (including percent encoding),
and conservative resolvable non-Markdown source literals. A reference from any
file outside the selection **blocks** until the owner can actually rebind it.
A non-inline link to moved material inside the selection also **blocks**:
asset and closed-graph writers can currently rewrite inline Markdown links,
not arbitrary reference definitions/HTML/CSS. Neither a source-directory
filename search nor a `referenceCoverage: complete` flag confers authority.

This is deliberately not certification of unseen third Workspaces, dynamic
runtime expressions or ignored/proprietary binary metadata. Such evidence must
be acquired and qualified through read-only host/connector tools before
changing any externally referenced material.
