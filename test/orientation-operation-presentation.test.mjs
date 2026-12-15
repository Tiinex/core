import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCommonCliDefaultOutput as project} from '../src/tooling/portable/adapters/cli/cli.common-output.js';
const runtime={commandInvocation:{executable:'/path with space/node',entrypoint:'/runtime with space/tiinex-portable.mjs'}};
const parsed={command:'orient-handoff-package',surfaceCommand:'orient',positionals:['/incoming with space/source.zip'],flags:{}};
const ws={id:'domain',title:'Domain',qualification:'qualified',archiveSha256:'fixture-digest'};
const core={status:'ready',workspaces:[ws],routes:[],entrypoint:{projection:{}},carrierProjection:{witness:'raw-unchanged'},findingSummary:{status:'valid',counts:{error:0,warning:0}},findings:[]};
const branches=['nextAction','capabilities','groundingBaseline','exploreDiscovery','groundingNavigation','sessionScratch'];
function restore(v,presentation,count){
 if (!v || typeof v!=='object') return v;
 if(Array.isArray(v))return v.map(x=>restore(x,presentation,count));
 let out=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,restore(x,presentation,count)]));
 if(typeof v.command==='string' && typeof v.cli==='string' && v.invocation && !v.runtime){
   count.n++;out.runtime=presentation.runtime;out.boundary??=presentation.executionBoundary;
 }
 return out;
}
for(const [name,input] of [['pointerless',core],['bootstrap only',{...core,workspaces:[]}],['routed',{...core,routes:[{state:'qualified',pointerPath:'route.trace.md',workspaceId:'domain'}]}],['selected',{...core,selection:{kind:'explicit'}}]]) {
 test(name+' compact presentation is exactly recoverable and preserves every direct invocation',()=>{
  const def=JSON.parse(JSON.stringify(project(input,parsed,runtime)));
  const full=JSON.parse(JSON.stringify(project(input,{...parsed,flags:{full:true}},runtime)));
  const common=def.operationPresentation;
  assert.ok(common.sharedOperationCount>0);assert.equal(common.runtime.entrypoint,runtime.commandInvocation.entrypoint);
  const count={n:0};
  for(const branch of branches){
    // Full raw orientation may omit null advice fields; no implicit action.
    assert.deepEqual(restore(def[branch],common,count),full[branch]??null,branch);
  }
  assert.equal(count.n,common.sharedOperationCount);
  assert.equal(full.carrierProjection.witness,'raw-unchanged');
  assert.equal(full.workspaces.length,input.workspaces.length);
  assert.deepEqual(def.selection??null,input.selection??null);
  if(name==='routed'){assert.equal(def.nextAction.command,'ground');assert.deepEqual(def.nextAction.invocation.args,[runtime.commandInvocation.entrypoint,'ground',parsed.positionals[0],'--route','route.trace.md']);assert.equal(def.capabilities,null);assert.equal(def.sessionScratch,null);}
  if(name==='bootstrap only'){assert.equal(def.groundingNavigation.artifactInventory,undefined);assert.equal(def.groundingNavigation.focusKnowledge,undefined);}
  if(name==='pointerless'){assert.equal(def.groundingNavigation.focusKnowledge.cli,def.groundingNavigation.readExactSource);assert.equal(def.capabilities.workingSetDecision.materializeSameWork.invocation.args[2],parsed.positionals[0]);}
  assert.ok(JSON.stringify(def).length<JSON.stringify({...def,operationPresentation:undefined,...Object.fromEntries(branches.map(k=>[k,full[k]??null]))}).length);
 });
}
test('blocked orientation does not project new execution choices or compact raw findings',()=>{
 const raw={...core,status:'blocked',routes:[{state:'qualified',pointerPath:'route.trace.md'}],findings:[{severity:'error',code:'fixture',message:'no qualification',runtime:{state:'unrelated'}}]};
 const d=project(raw,parsed,runtime);assert.equal(d.nextAction,null);assert.equal(d.groundingNavigation,null);assert.equal(d.operationPresentation,undefined);assert.deepEqual(d.actionableFindings,raw.findings);
 const f=project(raw,{...parsed,flags:{full:true}},runtime);assert.equal(f,raw);
});
test('nonexact runtime projection retains the explicit command prefix and truthful fallback state',()=>{
 const d=project(core,parsed,{commandPrefix:'custom-runtime'});assert.equal(d.operationPresentation.runtime.state,'explicit-command-prefix');assert.equal(d.groundingNavigation.focusKnowledge.invocation.commandPrefix,'custom-runtime');assert.equal(d.groundingNavigation.focusKnowledge.invocation.state,'explicit-command-prefix');
 const f=project(core,parsed,{});assert.equal(f.operationPresentation.runtime.state,'portable-source-fallback');assert.equal(f.groundingNavigation.focusKnowledge.invocation.state,'portable-source-fallback');
});
test('full mode preserves existing raw nextAction and capabilities fields if present',()=>{
 const raw={...core,nextAction:{kind:'raw-decision'},capabilities:{state:'raw-capability'}};const f=project(raw,{...parsed,flags:{full:true}},runtime);assert.equal(f.nextAction,raw.nextAction);assert.equal(f.capabilities,raw.capabilities);assert.ok(f.groundingNavigation.focusKnowledge.runtime);
 const explicitNull=project({...raw,nextAction:null,capabilities:null},{...parsed,flags:{full:true}},runtime);assert.equal(explicitNull.nextAction,null);assert.equal(explicitNull.capabilities,null);
});

test('multi-Workspace orientation offers optional explicit branching without replacing normal complete checkpoint',()=>{
 const input={...core,workspaces:[ws,{...ws,id:'second'}]};const d=project(input,parsed,runtime);
 const choice=d.capabilities.carrierContinuityDecision;
 assert.ok(choice.continueCompleteWorkingSet.invocation.args.includes('all'));
 const args=choice.branchWorkspaceSet.invocation.args;
 assert.ok(args.includes(parsed.positionals[0]));assert.ok(args.includes('--package-sibling-index'));assert.ok(args.includes('<selected-parent-workspace-ids>'));
 assert.equal(project(core,parsed,runtime).capabilities.carrierContinuityDecision.branchWorkspaceSet,undefined);
});

test('brief exact-runtime orientation drops only duplicate shell strings and preserves exact argv and every decision/finding',()=>{
 for(const input of [core,{...core,workspaces:[]},{...core,routes:[{state:'qualified',pointerPath:'route.trace.md',workspaceId:'domain'}]},{...core,workspaces:[ws,{...ws,id:'second'}]}]){
  const normal=JSON.parse(JSON.stringify(project(input,parsed,runtime)));
  const brief=JSON.parse(JSON.stringify(project(input,{...parsed,flags:{brief:true}},runtime)));
  const count={n:0};
  function prune(v){
   if(!v || typeof v!=='object')return v;
   if(Array.isArray(v))return v.map(prune);
   const exact=typeof v.command==='string' && typeof v.cli==='string' && v.invocation?.state==='exact-runtime-entrypoint';
   if(exact)count.n++;
   return Object.fromEntries(Object.entries(v).filter(([k])=>!(exact&&k==='cli')).map(([k,x])=>[k,prune(x)]));
  }
  for(const branch of branches)assert.deepEqual(brief[branch],prune(normal[branch]),branch);
  assert.equal(brief.operationPresentation.exactInvocationOnlyCount,count.n);
  assert.ok(count.n>0);
  for(const key of Object.keys(normal).filter(k=>!branches.includes(k)&&k!=='operationPresentation'))assert.deepEqual(brief[key],normal[key],key);
  assert.ok(JSON.stringify(brief).length<JSON.stringify(normal).length);
 }
 const fallback=project(core,{...parsed,flags:{brief:true}},{commandPrefix:'custom-runtime'});
 assert.equal(fallback.groundingNavigation.focusKnowledge.cli,project(core,parsed,{commandPrefix:'custom-runtime'}).groundingNavigation.focusKnowledge.cli);
 const full=project(core,{...parsed,flags:{brief:true,full:true}},runtime);
 assert.ok(full.groundingNavigation.focusKnowledge.cli);
 const blocked={...core,status:'blocked',findings:[{severity:'error',code:'fixture',message:'no qualification'}]};
 assert.deepEqual(project(blocked,{...parsed,flags:{brief:true}},runtime),project(blocked,parsed,runtime));
});
