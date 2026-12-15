import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { nativeEntryByName, nativeEntryContentSource } from './native-entry-fixtures.mjs';
import { sealC14nV2Self } from '../../src/integrity/integrity.c14nV2.js';
import { readPortableSelectedContent } from '../../src/tooling/portable/content/contentSource.read.js';

export function targetEntryFixture({ label = 'Example Web', canonicalIdentifier = 'example.entry.target.web.v1', targetIdentifier = 'example.web' } = {}) {
  const source = nativeEntryByName('start');
  assert.ok(source);
  let markdown = source
    .replace(/  - Current Schema: \[tiinex\.entry\.session\.v1\]\([^\n]+\)\n/, '  - Current Schema: [tiinex.entry.target.v1](tiinex.entry.target.v1.schema.md)\n')
    .replace('# Start\n', `# ${label}\n`)
    .replace('- Name: Start\n', `- Name: ${label}\n`)
    .replace('- Canonical Identifier: tiinex.core.entry.start.v1\n', `- Canonical Identifier: ${canonicalIdentifier}\n`)
    .replace('- Entry Family: tiinex.guided-entry.native.v1\n', '- Entry Family: example.target-entry.v1\n')
    .replace('- Human Label: Start\n', `- Human Label: ${label}\n`)
    .replace('- Purpose: Establish an initial qualified working orientation from the available carried material before substantive work begins.\n', '- Purpose: Augment a purpose Entry with one example web execution environment.\n')
    .replace('\n## Interpretation Limits\n', `\n## Target Identity\n\n- Target Handle: example-web\n- Target Kind: interactive-web-host\n- Canonical Target Identifier: ${targetIdentifier}\n- Provider: Example\n- Host: Example Web\n- Human Label: ${label}\n\n## Target Capabilities\n\n- Provides: file upload, conversation branching\n- Limitations: finite context, host-local state\n\n## Target Compatibility\n\n- Compatible Entry Families: tiinex.guided-entry.native.v1\n- Compatibility Notes: Example compatibility restriction for discovery tests.\n\n## Target Material\n\n- Example host guidance\n  - Reference: https://example.invalid/process\n  - Purpose: Supply host-specific continuity guidance.\n\n## Interpretation Limits\n`)
    .replace(/  - Value:[^\n]*/, '  - Value: ');
  const sealed = sealC14nV2Self(markdown);
  assert.equal(sealed.state, 'sealed');
  return `${sealed.markdown}\n`;
}

export const settingsSection = '## Portable Operation Settings\n\n- Handoff Extra Extension: preview\n- Handoff Extra Extension Link Label: Alternative Preview (ZIP bytes)\n\n';
export function operationTargetFixture({ purpose=false, extra='', declaration=settingsSection }={}) {
  const id='@example/target', sourcePath='.topics/.entries/where/example/001-example.trace.md';
  const body=(purpose ? nativeEntryByName('start') : targetEntryFixture()).replace('## Interpretation Limits',declaration+extra+'## Interpretation Limits');
  const sealed=sealC14nV2Self(body);assert.equal(sealed.state,'sealed');
  const data=new TextEncoder().encode(sealed.markdown), sha256=createHash('sha256').update(data).digest('hex');
  const runtime={contentSources:[nativeEntryContentSource(),{status:'ready',source:{id,kind:'test-fixture'},entries:[{sourceId:id,sourcePath,surface:'.entries',surfaceRoot:'.topics/.entries',data,bytes:data.byteLength,sha256}]}]};
  const read=readPortableSelectedContent({contentSources:runtime.contentSources,sourceId:id,sourcePath});
  const binding=`${id}::${sourcePath}#sha256=${sha256}`;
  return {runtime,read,binding};
}
