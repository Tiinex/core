import { parseArtifactMarkdown } from '../../../artifacts/artifact.parse.js';
import { canonicalC14nV2SelfState } from '../../../integrity/integrity.c14nV2.js';
import { sha256Hex } from '../../../export/package.bytes.js';
import { parsePortableSchemaDocument } from '../schema/schema.contract.js';
import { readPortableSelectedContent } from './contentSource.read.js';

// A read-only body-section navigation primitive. Selection of source/section
// never establishes its applicability, lineage currentness or semantic authority.
const MAX_EXCERPT_BYTES = 12 * 1024;
const MAX_MATCHES = 12;
const encoder = new TextEncoder();
const digest = text => sha256Hex(encoder.encode(text));
const basis = 'exact-complete-body-section-normalized-line-endings-and-surrounding-whitespace';

export function qualifiedBodySections(read, expectedSha256 = read?.sha256) {
  if (!read || typeof read.content !== 'string' || !/^[a-f0-9]{64}$/.test(expectedSha256 || '') || read.sha256 !== expectedSha256 || digest(read.content) !== expectedSha256) {
    return { reason: 'source-digest-mismatch' };
  }
  const artifact = parseArtifactMarkdown(read.content);
  if (!artifact.hasContinuityContext || canonicalC14nV2SelfState(read.content).state !== 'verified' || !artifact.envelope.current.schema.id) {
    return { reason: 'artifact-self-integrity-or-envelope-unverified' };
  }
  return { schemaId: artifact.envelope.current.schema.id, sections: parsePortableSchemaDocument(artifact.body.text).sections.filter(s => s.level > 1) };
}

export function readExactBodySection(read, section, expectedSha256) {
  const qualified = qualifiedBodySections(read, expectedSha256);
  if (qualified.reason) return { reason: qualified.reason };
  const sections = qualified.sections.filter(s => s.title === section);
  if (sections.length !== 1) return { reason: 'section-missing-or-ambiguous' };
  const excerpt = sections[0].fullContent;
  if (encoder.encode(excerpt).byteLength > MAX_EXCERPT_BYTES) return { reason: 'section-too-large-read-exact-source' };
  return Object.freeze({ schemaId: qualified.schemaId, sourceSha256: expectedSha256, excerptSha256: digest(excerpt), excerpt, excerptBasis: basis });
}

// Search the *already catalogued* candidates only. Exclude envelope/integrity,
// and do not match a parent's entire descendant text as a second result. This
// is deterministic lexical discovery, not semantic ranking or automatic selection.
export function discoverGuidanceSections({ contentSources = [], candidates = [], query = '' } = {}) {
  const q = String(query).trim().toLowerCase();
  if (!q || q.length > 256) return { state: 'not-searched', reason: 'bounded-query-required', matches: [] };
  const hits = [], seen = new Set();
  let inspected = 0, unavailable = 0;
  for (const candidate of candidates) {
    const sourceId = candidate.sourceId, sourcePath = candidate.artifactPath || candidate.sourcePath;
    if (!sourceId || !sourcePath) continue;
    const key = `${sourceId}\0${sourcePath}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const read = readPortableSelectedContent({ contentSources, sourceId, sourcePath });
    const qualified = read.status === 'ready' ? qualifiedBodySections(read) : { reason: read.reasonCode };
    if (qualified.reason) { unavailable++; continue; }
    inspected++;
    for (const s of qualified.sections) {
      const heading = s.title.toLowerCase().includes(q);
      // A section's direct content, not fullContent, avoids ancestor duplicates.
      const text = s.content.replace(/\s+/gu, ' ');
      const i = text.toLowerCase().indexOf(q);
      if (!heading && i < 0) continue;
      const ambiguous = qualified.sections.filter(other => other.title === s.title).length !== 1;
      const start = Math.max(0, i - 80);
      const safeStart = start && /[\uDC00-\uDFFF]/u.test(text[start]) ? start - 1 : start;
      const snippet = Array.from(text.slice(safeStart)).slice(0, 240).join('');
      hits.push({ sourceId, sourcePath, sourceSha256: read.sha256, schemaId: qualified.schemaId, section: s.title, bodyLine: s.line, matchField: heading ? 'heading' : 'body', matchExcerpt: snippet,
        readMode: !ambiguous && encoder.encode(s.fullContent).byteLength <= MAX_EXCERPT_BYTES ? 'section' : 'full-source' });
    }
  }
  hits.sort((a,b) => Number(b.matchField === 'heading') - Number(a.matchField === 'heading') || a.sourceId.localeCompare(b.sourceId) || a.sourcePath.localeCompare(b.sourcePath) || a.bodyLine - b.bodyLine);
  return { state: 'searched', query: q, inspected, unavailable, matching: hits.length, shown: Math.min(hits.length, MAX_MATCHES), omitted: Math.max(0,hits.length - MAX_MATCHES), matches: hits.slice(0,MAX_MATCHES), boundary: 'Lexical matches in read-qualified catalogued Entry/Process and self-verified documentation body sections. Candidates may be historical, incomplete, or inapplicable; inspect actual source and surrounding context. No automatic method, authority, acceptance or action selection.' };
}
