import path from 'node:path';
import { lstat, readdir } from 'node:fs/promises';
import { readAuthorSnapshot } from './author.transaction.js';
import { cleanRelative } from '../../lineage/asset.relocation.projection.js';
import { sha256Hex, utf8Bytes } from '../../../../export/package.bytes.js';

// Same reference inventory basis used by local asset relocation. Unknown
// binary formats and runtime/private trees cannot certify semantic closure.
export const LOCAL_REFERENCE_EXCLUDED_TREES = new Set(['.git','.tiinex','node_modules']);
export const LOCAL_REFERENCE_TEXT_EXTENSIONS = new Set(['.md','.markdown','.txt','.json','.jsonc','.js','.mjs','.cjs','.ts','.tsx','.jsx','.html','.htm','.css','.scss','.yaml','.yml','.xml','.svg','.toml','.sh','.ps1','.py','.cs','.java','.rs','.go','.sql','.csv','.rst','.adoc','.ini','.cfg','.conf']);
export const LOCAL_REFERENCE_MAX_TEXT_BYTES = 8 * 1024 * 1024;
export const isReferenceText = relative => LOCAL_REFERENCE_TEXT_EXTENSIONS.has(path.posix.extname(relative).toLowerCase()) || /^(?:README|LICENSE|NOTICE|\.gitignore|\.gitattributes|Dockerfile|Makefile)$/i.test(path.posix.basename(relative));

export async function inspectLocalWorkspaceReferenceInventory(root, {maxTextBytes = LOCAL_REFERENCE_MAX_TEXT_BYTES} = {}) {
  const rootInfo=await lstat(root);
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) throw Error('portable.maintain.workspace-not-physical-directory');
  const members=new Map(), unsupported=[];
  async function visit(dir='') {
    const entries=await readdir(path.join(root,dir),{withFileTypes:true});
    for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))) {
      if (LOCAL_REFERENCE_EXCLUDED_TREES.has(entry.name)) continue;
      const p=dir?`${dir}/${entry.name}`:entry.name;
      if (!cleanRelative(p)) throw Error(`portable.maintain.unsafe-inventory-path:${p}`);
      if(entry.isSymbolicLink()) throw Error(`portable.maintain.symlink-reference-scope-unqualified:${p}`);
      if(entry.isDirectory()) {await visit(p);continue;}
      if(!entry.isFile()) throw Error(`portable.maintain.special-file-reference-scope-unqualified:${p}`);
      if(!isReferenceText(p)) {unsupported.push(p);continue;}
      const info=await lstat(path.join(root,p));
      if(info.size>maxTextBytes) throw Error(`portable.maintain.reference-text-size-limit:${p}:increase --max-text-bytes for qualified inspection`);
      const snap=await readAuthorSnapshot(root,p);
      if(snap.bytes===null || snap.bytes.length!==info.size || snap.bytes.length>maxTextBytes) throw Error(`portable.maintain.reference-inventory-drift:${p}`);
      const text=snap.bytes.toString('utf8');
      if(!Buffer.from(text,'utf8').equals(snap.bytes)) throw Error(`portable.maintain.reference-text-not-lossless-utf8:${p}`);
      members.set(p,{snapshot:snap,text,sha256:sha256Hex(snap.bytes)});
    }
  }
  await visit();
  return {members,unsupported:unsupported.sort(),digest:referenceInventoryDigest(members,unsupported)};
}

// Include mode and exact text bytes, and unsupported path presence. No claim
// that the contents of binary files or dynamically computed references were
// interpreted. Directory emptiness is not a semantic inventory member.
export function referenceInventoryDigest(members,unsupported=[]) {
  return sha256Hex(utf8Bytes(JSON.stringify({text:[...members].sort(([a],[b])=>a.localeCompare(b)).map(([p,x])=>[p,x.sha256,x.snapshot.mode]),unsupported:[...unsupported].sort()})));
}
