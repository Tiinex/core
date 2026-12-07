# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Current
  - Current Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-07 18:44:17
  - Authors: Anchor (ChatGPT)
  - Summary: Resolve explicit authoring destinations before local writes
  - Status: ready/local

---

# Resolve explicit authoring destinations before local writes

## Objective
Prevent silent fallback to the current working directory when an actor intends a different authoring root, independently of any purpose Entry.

## Done Criteria
Accept consistent explicit positional or named Workspace roots, reject missing, contradictory or unsupported author arguments, expose absolute destination in preflight, support optional expected absolute path binding on apply, and regress intentional independent destinations and mismatched working directories. Preserve existing qualified authoring and integrity rules.

## Scope
Core portable common authoring CLI and diagnostics. No claim of global filesystem sandboxing, semantic ownership, or automatic authority; no repair of external historical writes.

## Dependencies
Exact V4 retrospective and cross-domain investigation in Business; predecessor Core runtime. No remote mutation.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: A3cuYmSCwPg6vGCNbK6_Des4vq1-e0OQMAiBKsRuNdw