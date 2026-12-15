import { assertPortableOutputPath } from '../../../workspaces/path.portability.js';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { inspectExportPackageBundle } from '../../../export/package.builder.js';
import { packageFileBytes } from '../../../export/package.bytes.js';
import { createDeterministicStoredZip, safeZipPath } from './deterministic.zip.js';

export function portableRuntimePackageZipBuffer(bundle = {}) {
  const inspection = inspectExportPackageBundle(bundle);
  if (inspection.status !== 'valid') throw new Error('portable.runtime-package.zip.bundle.invalid');
  const entries = (bundle.files || []).map((file) => ({ name: safeZipPath(file.path), data: bufferViewOfPackageFile(file) }));
  if (entries.some((entry) => !entry.name)) throw new Error('portable.runtime-package.zip.path.invalid');
  return createDeterministicStoredZip(entries);
}

export async function writePortableRuntimePackageZip(bundle = {}, outputPath = '') {
  const target = path.resolve(String(outputPath || '').trim());
  if (!outputPath) throw new Error('portable.runtime-package.zip.output.required');
  if (!target.toLowerCase().endsWith('.zip')) throw new Error('portable.runtime-package.zip.output.extension');
  assertPortableOutputPath(path.basename(target),{absolutePath:target});
  const buffer = portableRuntimePackageZipBuffer(bundle);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer);
  return Object.freeze({
    schema: 'tiinex.portable.runtime-package.zip-write.v1',
    status: 'written',
    path: target,
    bytes: buffer.length,
    packageId: bundle.packageId || '',
    boundary: Object.freeze({ localFilesystemWrite: true, remoteWrite: false, sourceMutation: false })
  });
}


function bufferViewOfPackageFile(file = {}) {
  const value = file.data;
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  const bytes = packageFileBytes(file);
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
