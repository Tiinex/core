import { sha256Hex, utf8Bytes } from '../export/package.bytes.js';

// Runtime-local representation identity, not a Source, Workspace, or provider
// identity. Hosts choose custody and lifetime; no implicit global store or I/O.
export function materialByteReference(value, store, textProjection) {
  const bytes = exactByteView(value);
  if (!bytes) throw new TypeError('material.bytes.required');
  const reference = Object.freeze({ sha256: sha256Hex(bytes), byteLength: bytes.byteLength,
    ...(typeof textProjection === 'string' ? { textSha256: sha256Hex(utf8Bytes(textProjection)) } : {}) });
  if (store) store.put(reference, bytes);
  return reference;
}

export function matchesMaterialBytes(reference, value) {
  const bytes = exactByteView(value);
  return Boolean(bytes && reference && bytes.byteLength === reference.byteLength && sha256Hex(bytes) === reference.sha256);
}

// Synchronous access for the existing synchronous tree-bundle contract.
// A host with asynchronous custody can stage a scoped reader before export.
export function readMaterialBytes(reference, reader) {
  if (!reference || typeof reader?.read !== 'function') return { state: 'unavailable' };
  let value;
  try { value = reader.read(reference); } catch { return { state: 'unavailable' }; }
  if (value == null) return { state: 'unavailable' };
  const bytes = exactByteView(value);
  if (!matchesMaterialBytes(reference, bytes)) return { state: 'mismatch' };
  return { state: 'available', bytes };
}

// Optional small host-neutral reference implementation. The caller owns the
// store and its lifetime. Identical byte representations may share custody;
// this says nothing about whether their source observations are identical.
export function createMemoryMaterialStore() {
  const members = new Map();
  return Object.freeze({
    put(reference, value) {
      if (!matchesMaterialBytes(reference, value)) throw new Error('material.bytes.mismatch');
      if (!members.has(reference.sha256)) members.set(reference.sha256, exactByteView(value).slice());
    },
    read(reference) { return members.get(reference?.sha256)?.slice() ?? null; },
    clear() { members.clear(); }
  });
}

function exactByteView(value) {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
}
