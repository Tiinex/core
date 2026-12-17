# Core-owner consumer finding: ordinary asset retention and tree export fidelity

Disposition: App/Site consumer evidence and contract request, not a Core Task, Handoff, release or change to shared source. Preserve existing Core owner responsibility. User prioritizes import/export, adapters and local extension compatibility over create/edit.

## Exact reproduced failure

Input supplied by Sigma: `tiinex-cultivation-evolution-001.zip`, 48,205,737 bytes, SHA-256 `e19d507fe7c1e93b0f53f7aa48edc6d8b9898196a912eba49d09c564b05f0eac`. This sample contains 340 non-directory members. Carried Core archive SHA-256 `b4a7df143a0634338db91a429e3f717b4389da5be3173bcb671c1c582c3dff66`, product package 0.1.1. Do not substitute bootstrap runtime for product Core.

Actual App/Core Node materialization and Chromium native File/module probes: 174 records, one Workspace descriptor and 165 assets, zero reported adapter warnings/errors. The new ordinary local placement opens a separate local occurrence preserving existing Workspace, or adds to explicitly chosen Workspace through original conflict authority. It does not activate declared sources. These counts do not prove raw asset retention.

Direct diagnostic invocation of existing Core `buildWorkspaceTreeExportBundle` + `exportTreeZipUint8Array` on the separate occurrence, compared against every original member by exact path and bytes:

| Observation | Count |
| --- | ---: |
| Exact Markdown members including descriptor | 175 |
| Image members emitted as data URL text under original names | 133 |
| Assets omitted (content unavailable) | 32 |
| Export members | 308 |
| Original non-directory members | 340 |

All 133 changed members begin with `data:`. No path renaming explains the differences. Bundle status degraded with 32 `export.tree.asset.content-unavailable` warnings, no errors; it does not report the 133 representation corruptions. The corrupt diagnostic ZIP is deliberately NOT carried as a usable product export. `placement-probe.mjs` regenerates it in disposable scratch only; `capture-export-audit.json` records per-member observations without copying input/output content.

## Root cause and owner boundary

- `core/src/adapters/archive/archive.adapter.js`, `assetFromImportEntry`: preview policy stores bounded text/image data URL only, omits larger/non-previewable material and returns no general exact raw-byte accessor. Asset counts are not source-byte coverage. App `workspace.lifecycle.js` stores preview fields and material availability. Retaining full archives in localStorage is not an acceptable replacement.
- `core/src/export/tree.bundle.js`, `treeFileForAsset`: prefers `asset.content` or `asset.dataUrl`, passes the string to `makeTextFile`, so the ZIP writer encodes the URL as text. Core already owns `packageAssetBytes`, `packageFileByteView` and the ZIP writer. Reuse the qualified byte semantics rather than introducing a competing App serializer.
- App now conservatively refuses tree download when Core reports skipped assets, emits matching data URL preview text as asset file content, or reports a blocked tree bundle. It rechecks from current Workspace on explicit execution; no synthetic download is attempted. This is a bounded fail-closed consumer guard, not a generalized proof of asset integrity or a fix of Core. It may block an otherwise useful partial export; explicit truthful partial-export disposition needs owner/user design.

## Requested joint contract

1. Exact source-member byte identity, size/digest and explicit availability independent of visual preview policy, including arbitrary files, empty files, large assets and nested archive files; qualified raw-byte access through authorized host/provider without storing large source bytes in route or localStorage. Missing/unavailable material must have explicit diagnostic state. No silent loss from a successful import.
2. Tree manufacture accepts exact raw file bytes, distinguishes representation from preview, validates byte coverage and reports complete vs explicitly partial/degraded output. Reuse existing Core package byte primitives and writer; App owns human review/choice and local host binding, not another byte encoder.
3. Consumer tests on actual original capture: 340/340 exact members where raw bytes are authorized and available; altered preview/size, missing raw material, empty files, non-image binary, same-name separate roots, cancellation and stale destination, no raw bytes in route/history/logs. Test ordinary tree separately from Package V1 Incoming/Outgoing and legacy recoverability package. Keep source identity distinct from local Workspace occurrence and session.
4. Jointly agree storage/accessor contract before host integration with Chrome/Firefox. A tab ID, data URL preview and filename are not source authority. Preserve operator-approved input handle lifetimes, read/abort/expiry, no hidden remote acquisition. Source/adapter and actual export coverage must be tested separately from presentation.

## Reproduction

Use exact carried sibling app/core roots. Link App's `@tiinex/core` to product Core in isolated scratch. Run `node placement-probe.mjs <exact-capture-path>` from scratch; this writes a diagnostic corrupt export, do not distribute it as a valid tree. Compare original/diagnostic members with `verify-capture-export.py`; inspect compact JSON. Browser probe uses existing native import-map fixture, not mounted React, and verifies consumer refusal and no external requests. Sample remains separate operator input, not embedded in carrier.
