import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildToolingBootstrapTransportFiles } from '../src/tooling/portable/adapters/node/handoff.manufacture.bootstrap.js';
const coreRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nativeRoot = path.resolve(process.env.TIINEX_TEST_NATIVE_ROOT || path.join(coreRoot, '..', 'native'));
const result = await buildToolingBootstrapTransportFiles({ contentRoots: [nativeRoot] });
if (result.summary.status !== 'embedded-qualified') throw new Error('Bootstrap build failed');
if (!result.manifest.content.entries.some(entry => entry.surface === '.schemas')) throw new Error('Bootstrap build missing selected schema content');
console.log(JSON.stringify(result.summary));
