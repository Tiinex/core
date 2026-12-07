import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseArtifactMarkdown } from '../../../../artifacts/artifact.parse.js';
import { canonicalC14nV2SelfState } from '../../../../integrity/integrity.c14nV2.js';
import { parsePortableSchemaDocument } from '../../schema/schema.contract.js';
import { readPortableSelectedContent } from '../../content/contentSource.read.js';
import { discoverCarrierFrontier } from '../node/carrierFrontier.discovery.js';

// Experimental *presentation* binding supplied explicitly by the current host
// or caller. It contains selectors, not semantic instructions. No persistent
// session state, heuristic applicability, or new artifact schema is involved.
const OPERATIONS = new Set(['init-workspace', 'author', 'manufacture-handoff-package', 'review-deliverable']);
const PHASES = new Set(['before', 'after', 'after-preflight']);
const MAX_CONTEXT_BYTES = 64 * 1024;
const MAX_EXCERPT_BYTES = 12 * 1024;
const MAX_SOURCES = 4;
const BOUNDARY = 'Experimental read-only presentation of exact caller-selected source sections. Selection, currentness, applicability, authority and satisfaction remain to be established by the actor. No semantic PASS, execution, write permission, acceptance or transport change is inferred. A partial recovery checkpoint remains permitted.';
const digest = value => createHash('sha256').update(value).digest('hex');

export function decisionGuidanceOperationSupported(operation) { return OPERATIONS.has(operation); }
export function decisionGuidancePhase(parsed) {
  return parsed.command === 'author' && (parsed.flags?.preflight || parsed.flags?.['validate-only']) ? 'after-preflight' : 'after';
}

function projection(operation, phase, state, detail = {}) {
  return Object.freeze({ schema: 'tiinex.portable.decision-guidance.v1', operation, phase, state, ...detail, boundary: BOUNDARY });
}

// Deliberately keep runtime-only presentation separate from normal command
// inputs. A corrupt or stale context may suppress advice but cannot turn an
// otherwise qualified checkpoint into a blocked one.
export async function readDecisionGuidanceContext(parsed, runtime = {}) {
  const requested = parsed.flags?.['decision-context'] ?? runtime.decisionContextPath ?? process.env.TIINEX_DECISION_CONTEXT;
  if (requested === undefined || requested === '') return null;
  if (typeof requested !== 'string' || !requested.trim()) return { error: 'context-path-invalid' };
  try {
    const resolved = path.resolve(requested);
    const info = await stat(resolved);
    if (!info.isFile() || info.size > MAX_CONTEXT_BYTES) return { error: 'context-not-bounded-file' };
    const bytes = await readFile(resolved);
    if (bytes.length > MAX_CONTEXT_BYTES) return { error: 'context-not-bounded-file' };
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!Array.isArray(value?.bindings) || value.bindings.length > 32 || !value.bindings.every(validBinding)) return { error: 'context-bindings-invalid' };
    const keys = value.bindings.map(x => `${x.operation}:${x.phase}`);
    if (new Set(keys).size !== keys.length) return { error: 'context-bindings-ambiguous' };
    return { bindings: value.bindings, contextSha256: digest(bytes), contextDirectory: path.dirname(resolved) };
  } catch { return { error: 'context-unreadable-or-invalid-json' }; }
}

function validBinding(binding) {
  return binding && OPERATIONS.has(binding.operation) && PHASES.has(binding.phase) &&
    (binding.phase !== 'after-preflight' || binding.operation === 'author') &&
    Array.isArray(binding.sources) && binding.sources.length > 0 && binding.sources.length <= MAX_SOURCES && binding.sources.every(validSelector);
}
function nonempty(v) { return typeof v === 'string' && v.trim().length > 0; }
function validSelector(s) {
  if (!s || !nonempty(s.section) || !/^[a-f0-9]{64}$/.test(s.sha256 || '')) return false;
  return s.kind === 'runtime-content' ? nonempty(s.sourceId) && nonempty(s.sourcePath) :
    s.kind === 'carried-artifact' ? nonempty(s.carrier) && nonempty(s.focus) : false;
}

export async function projectDecisionGuidance(parsed, runtime = {}, phase = decisionGuidancePhase(parsed)) {
  const operation = parsed.command;
  if (!OPERATIONS.has(operation) || !PHASES.has(phase)) return projection(operation, phase, 'unavailable', { reason: 'unsupported-operation-or-phase' });
  const context = await readDecisionGuidanceContext(parsed, runtime);
  if (!context) return null;
  if (context.error) return projection(operation, phase, 'unavailable', { reason: context.error });
  const binding = context.bindings.find(b => b.operation === operation && b.phase === phase);
  if (!binding) return null;
  const material = [];
  for (const selector of binding.sources) {
    const { kind, sha256, section } = selector;
    const locator = kind === 'runtime-content' ? { kind, sourceId: selector.sourceId, sourcePath: selector.sourcePath } :
      { kind, carrier: path.resolve(context.contextDirectory, selector.carrier), focus: selector.focus };
    try {
      let read;
      if (kind === 'runtime-content') {
        read = readPortableSelectedContent({ contentSources: runtime.contentSources || [], sourceId: locator.sourceId, sourcePath: locator.sourcePath });
        if (read.status !== 'ready') { material.push({ ...locator, section, state: 'unavailable', reason: read.reasonCode }); continue; }
      } else {
        const result = await discoverCarrierFrontier({ carrier: locator.carrier, focus: locator.focus, readContent: true, brief: true, limit: 1 });
        read = result.sourceRead;
        if (!read || read.materialKind === 'ordinary-workspace-member' || result.status === 'blocked' || result.focus?.parentIntegrityFindings?.some(f => f.nodeId === locator.focus)) {
          material.push({ ...locator, section, state: 'unavailable', reason: 'exact-carried-artifact-unavailable-or-lineage-mismatch' }); continue;
        }
      }
      // Do not display stale bytes or silently substitute another revision.
      if (read.sha256 !== sha256 || digest(Buffer.from(read.content, 'utf8')) !== sha256) {
        material.push({ ...locator, section, state: 'unavailable', reason: 'source-digest-mismatch', expectedSha256: sha256, observedSha256: read.sha256 }); continue;
      }
      const artifact = parseArtifactMarkdown(read.content);
      if (!artifact.hasContinuityContext || canonicalC14nV2SelfState(read.content).state !== 'verified' || !artifact.envelope.current.schema.id) {
        material.push({ ...locator, section, state: 'unavailable', reason: 'artifact-self-integrity-or-envelope-unverified' }); continue;
      }
      // Reuse existing heading navigation. Exact full section (including
      // subordinate headings), or no excerpt. No paraphrase or silent cut.
      const sections = parsePortableSchemaDocument(artifact.body.text).sections.filter(s => s.title === section && s.level > 1);
      if (sections.length !== 1) { material.push({ ...locator, section, state: 'unavailable', reason: 'section-missing-or-ambiguous' }); continue; }
      const excerpt = sections[0].fullContent;
      if (Buffer.byteLength(excerpt, 'utf8') > MAX_EXCERPT_BYTES) { material.push({ ...locator, section, state: 'unavailable', reason: 'section-too-large-read-exact-source', sha256 }); continue; }
      material.push(Object.freeze({ ...locator, section, state: 'projected', sourceSha256: sha256, schemaId: artifact.envelope.current.schema.id, excerptSha256: digest(Buffer.from(excerpt,'utf8')), excerpt, excerptBasis: 'exact-complete-body-section-normalized-line-endings-and-surrounding-whitespace' }));
    } catch { material.push({ ...locator, section, state: 'unavailable', reason: 'selected-material-read-failed' }); }
  }
  const count = material.filter(m => m.state === 'projected').length;
  return projection(operation, phase, count === material.length ? 'projected' : count ? 'partial' : 'unavailable', {
    contextSha256: context.contextSha256, material: Object.freeze(material),
    nextAction: 'Reconsider the actual intended action against the selected material where applicable; recover the full exact source if context is missing. This is a reading aid, not a gate or proof that the action meets the guidance.'
  });
}

export async function withDecisionGuidance(result, parsed, runtime) {
  if (!OPERATIONS.has(parsed.command)) return result;
  const guidance = await projectDecisionGuidance(parsed, runtime);
  return guidance ? Object.freeze({ ...result, decisionGuidance: guidance }) : result;
}
