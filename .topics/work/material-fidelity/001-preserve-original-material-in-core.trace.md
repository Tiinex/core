# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.project.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/coordination/project/tiinex.project.v1.schema.md)
  - Created At: 2026-10-03 22:13:35
  - Trace: [001-1-3-tiinex-tooling-project.trace.md](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md)
  - Origin:
    - [browse + git](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md)
- Current
  - Current Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-16 23:23:03
  - Authors: Anchor
  - Why: Site reproduced loss and corruption of original files in tree export
  - Summary: Preserve raw file bytes independently of previews for import, export and Collectors
  - Status: ready/local

---

# Preserve original material in Core

## Objective

Make imported files exportable with their original bytes, independently of previews, and give Chrome, App and future custom Collectors a small reusable material-access mechanism. Site Anchor reproduced corrupted and omitted files when exporting a real conversation Workspace. Sigma also requires Collection to coexist with existing projects without damaging their contents.

## Done Criteria

- A complete export of the supplied Capture fixture preserves all 340 files by path and bytes; missing material is reported rather than silently replaced by preview text.
- Empty files, arbitrary binary, nested archives, BOM and invalid UTF-8 survive unchanged when original material is available. Deliberate text edits and explicitly partial exports remain possible.
- Hosts choose material custody and lifetime; the shared mechanism does not fetch or write to a Workspace implicitly, require large bytes in serialized state, or assume ChatGPT-specific identity.
- Verify reuse by a small domain-neutral Collector and non-destructive placement in a populated local project using existing transaction mechanics. Preserve the actual results here, with browser and persistent custody limitations visible.
- Supply a reviewable Core candidate to Sigma and a separately addressed integration/review Handoff to Chrome Anchor. Actual acceptance, landing, browser integration and release remain distinct.

## Scope

Core archive import, raw material access, tree export and focused tests. Reuse existing ZIP, SHA-256 and local author transaction mechanics. No new Docs schema, persisted sidecar, compulsory Collector pipeline, host permission model, Chrome/App implementation, or generalized lineage-generation contract. Collector placement and reconciliation design remain open to joint review. No remote mutation.

## Dependencies

Existing Tiinex Tooling Project; Site Anchor's raw material finding; the exact Core baseline Git tree 7a1e45d6056c8803a25233801c967c039508534f; Sigma's separately supplied Capture fixture (SHA-256 e19d507fe7c1e93b0f53f7aa48edc6d8b9898196a912eba49d09c564b05f0eac). This Task is recorded during rework of an already implemented but rejected delivery; it does not claim that the original implementation was preceded by this artifact.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-1-3-tiinex-tooling-project.trace.md](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md)
  - Value: YlMb1HXKR832_oAFuyIni3y_5gPLlNkz5kZKNhX02XA

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: 67qqYpzLraBE4p7KKAWUA_Ys0UlsqbpKaVOd7L-W5Ss