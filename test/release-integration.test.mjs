import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {gunzipSync} from 'node:zlib';
import {runRelease} from '../src/release/run.mjs';

function readTarEntry(gzipBytes,wanted) {
 const tar=gunzipSync(gzipBytes);let offset=0;
 while(offset+512<=tar.length) {
  const header=tar.subarray(offset,offset+512);if(header.every(byte=>byte===0))break;
  const field=(start,length)=>header.subarray(start,start+length).toString('utf8').replace(/\0.*$/,'').trim();
  const name=field(0,100),prefix=field(345,155),full=prefix?`${prefix}/${name}`:name;
  const sizeText=field(124,12);const size=sizeText?Number.parseInt(sizeText,8):0;if(!Number.isFinite(size))throw Error(`Invalid tar size for ${full}`);
  const start=offset+512,end=start+size;if(end>tar.length)throw Error(`Truncated tar entry ${full}`);
  if(full===wanted)return tar.subarray(start,end);
  offset=start+Math.ceil(size/512)*512;
 }
 throw Error(`Tar entry not found: ${wanted}`);
}
test('release prepares exact source, keeps canonical versions unchanged and detects archive tampering',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'tiinex-release-'));
 const saved=globalThis.fetch;let metadata={name:'@tiinex/fixture',versions:{}};
 const git=(...args)=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
 try{
  await fs.mkdir(path.join(root,'.github'));await fs.mkdir(path.join(root,'src'));
  const original={name:'@tiinex/fixture',version:'0.1.0',type:'module',files:['src'],repository:{url:'git+https://github.com/Tiinex/fixture.git'}};
  await fs.writeFile(path.join(root,'package.json'),JSON.stringify(original));await fs.writeFile(path.join(root,'src/index.js'),'export const ready = true;\n');await fs.writeFile(path.join(root,'.gitignore'),'.release/\n');await fs.writeFile(path.join(root,'.github/release-policy.json'),JSON.stringify({repository:'Tiinex/fixture'}));
  git('init','-b','master');git('config','user.name','Local Test');git('config','user.email','test@example.invalid');git('add','.');git('commit','-m','feat: initial fixture');const commit=git('rev-parse','HEAD');
  globalThis.fetch=async()=>({status:200,ok:true,json:async()=>metadata});
  const env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/master',GITHUB_REPOSITORY:'Tiinex/fixture',GITHUB_SHA:commit,TIINEX_ENABLE_NPM_PUBLISH:'true'};
  const plan=await runRelease({cwd:root,argv:['prepare'],env});assert.equal(plan.version,'0.1.0');assert.ok(plan.integrity.startsWith('sha512-'));assert.deepEqual(JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8')),original);assert.equal(git('status','--porcelain'),'');
  const tar=path.join(root,plan.file);const packed=JSON.parse(readTarEntry(await fs.readFile(tar),'package/package.json').toString('utf8'));assert.equal(packed.tiinexRelease.sourceCommit,commit);assert.equal(packed.gitHead,commit);
  metadata.versions['0.1.0']={...packed,dist:{integrity:plan.integrity}};
  const skip=await runRelease({cwd:root,argv:['prepare'],env});assert.equal(skip.action,'skip');
  await fs.writeFile(path.join(root,'src/index.js'),'export const ready = true; export const feature = true;\n');git('add','.');git('commit','-m','feat: second surface');const next=git('rev-parse','HEAD');
  const second=await runRelease({cwd:root,argv:['prepare'],env:{...env,GITHUB_SHA:next}});assert.equal(second.version,'0.2.0');assert.equal(second.previousCommit,commit);
  await fs.appendFile(path.join(root,second.file),'tamper');await assert.rejects(()=>runRelease({cwd:root,argv:['publish'],env:{...env,GITHUB_SHA:next}}),/tampered/);
  await assert.rejects(()=>runRelease({cwd:root,argv:['publish'],env:{...env,GITHUB_REF:'refs/heads/main'}}),/master-only/);
 }finally{globalThis.fetch=saved;await fs.rm(root,{recursive:true,force:true});}
});

test('placeholder recovery validates the exact registry receipt and source ancestry in the real release runner',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'tiinex-release-recovery-'));
 const saved=globalThis.fetch; const name='@tiinex/fixture';
 const metadata={name,versions:{}};
 const git=(...args)=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
 const commit=message=>{git('add','.');git('commit','-m',message);return git('rev-parse','HEAD');};
 try{
  await fs.mkdir(path.join(root,'.github'));await fs.mkdir(path.join(root,'src'));
  const pkg={name,version:'0.1.0',type:'module',files:['src'],repository:{url:'git+https://github.com/Tiinex/fixture.git'}};
  const put=async(rel,value)=>fs.writeFile(path.join(root,rel),JSON.stringify(value));
  await put('package.json',pkg);await put('.github/release-policy.json',{repository:'Tiinex/fixture'});await fs.writeFile(path.join(root,'src/index.js'),'export const ready = true;\n');await fs.writeFile(path.join(root,'.gitignore'),'.release/\n');
  git('init','-b','master');git('config','user.name','Local Test');git('config','user.email','test@example.invalid');const first=commit('initial');
  metadata.versions['0.1.0']={...pkg,gitHead:first};
  await put('package.json',{...pkg,version:'999.0.0'});const accidental=commit('accidental placeholder');
  const integrity='sha512-'+Buffer.alloc(64,9).toString('base64');
  metadata.versions['999.0.0']={...pkg,version:'999.0.0',gitHead:accidental,dist:{integrity}};
  const policy={repository:'Tiinex/fixture',retiredPlaceholderPublications:[{version:'999.0.0',sourceCommit:accidental,integrity,reason:'test recovery'}]};
  await put('.github/release-policy.json',policy);await put('package.json',pkg);const corrected=commit('fix: recover normal release');
  globalThis.fetch=async()=>({status:200,ok:true,json:async()=>metadata});
  const env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/master',GITHUB_REPOSITORY:'Tiinex/fixture',GITHUB_SHA:corrected,TIINEX_ENABLE_NPM_PUBLISH:'true'};
  const result=await runRelease({cwd:root,argv:['prepare'],env});assert.equal(result.version,'0.1.1');assert.equal(result.previousCommit,first);
  // Before an external publish can happen, a changed receipt or a newer normal release must stop it.
  metadata.versions['999.0.0'].dist.integrity='wrong';
  await assert.rejects(()=>runRelease({cwd:root,argv:['publish'],env}),/retirement.registry-receipt-mismatch/);
  metadata.versions['999.0.0'].dist.integrity=integrity;
  metadata.versions['0.1.2']={...pkg,version:'0.1.2',gitHead:corrected};
  await assert.rejects(()=>runRelease({cwd:root,argv:['publish'],env}),/newer-version-already-published/);
  delete metadata.versions['0.1.2'];
  // Exact published result is idempotent and needs no mutation.
  metadata.versions[result.version]={...pkg,version:result.version,gitHead:corrected,dist:{integrity:result.integrity}};
  assert.equal((await runRelease({cwd:root,argv:['publish'],env})).version,result.version);
  assert.equal((await runRelease({cwd:root,argv:['prepare'],env})).action,'skip');
  // An unrelated branch may not use this exception to publish older source.
  git('checkout','-b','divergent',first);await put('.github/release-policy.json',policy);const divergent=commit('unrelated recovery attempt');
  await assert.rejects(()=>runRelease({cwd:root,argv:['prepare'],env:{...env,GITHUB_SHA:divergent}}),/retirement.source-ancestry-required/);
 }finally{globalThis.fetch=saved;await fs.rm(root,{recursive:true,force:true});}
});
