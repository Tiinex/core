import { parseArtifactMarkdown } from './artifact.parse.js';
import { canonicalC14nV2SelfState, sealC14nV2Self } from '../integrity/integrity.c14nV2.js';

// Shared exact body maintenance; schema/Parent qualification is a caller duty.
export function replaceQualifiedArtifactBody(retained, body) {
  if (canonicalC14nV2SelfState(retained.markdown).state !== 'verified' || typeof body !== 'string' || !body.trim() || /^#\s+Continuity (?:Context|Integrity)\s*$/m.test(body.replace(/\r\n?/g,'\n'))) throw Error('portable.cli.author.body-revision.body-only-required');
  body = body.trim();
  const text=retained.markdown;
  const first=/^---[ \t]*\n/m.exec(text);
  const footers=[...text.matchAll(/^# Continuity Integrity[ \t]*$/gm)];
  if (!first || footers.length!==1 || footers[0].index<=first.index) throw Error('portable.cli.author.body-revision.structure-unqualified');
  const divider=/\n---[ \t]*\n[ \t\n]*$/.exec(text.slice(0,footers[0].index));
  if (!divider || divider.index<=first.index) throw Error('portable.cli.author.body-revision.structure-unqualified');
  const prefix=text.slice(0,first.index+first[0].length);
  const suffix=text.slice(divider.index);
  const sealed=sealC14nV2Self(`${prefix}\n${body}\n${suffix}`);
  if (sealed.state !== 'sealed') throw Error('portable.cli.author.body-revision.seal-failed');
  const result=parseArtifactMarkdown(sealed.markdown);
  if (JSON.stringify(result.envelope)!==JSON.stringify(retained.envelope) || JSON.stringify(result.integrity.entries.filter(x=>x.towards!=='self'))!==JSON.stringify(retained.integrity.entries.filter(x=>x.towards!=='self')) || result.body.text!==body.replace(/\r\n?/g,'\n').replace(/[ \t]+$/gm,'').trim()) throw Error('portable.cli.author.body-revision.preservation-blocked');
  return sealed.markdown;
}
