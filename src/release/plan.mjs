import {parseSemver, stableVersion, bumpVersion, recommendRelease} from './policy.mjs';
export const RELEASE_POLICY = 'tiinex.master-npm-release.v1';
export function compareVersion(a,b){const x=parseSemver(a),y=parseSemver(b);return x.major-y.major||x.minor-y.minor||x.patch-y.patch;}
// Only a specifically attested placeholder publication can be retired from the
// normal version sequence. Ordinary stable versions (including deprecated ones)
// still count. Neither a movable dist-tag nor a version pattern is an exclusion.
export function releaseRegistryFrontier(metadata, retiredPlaceholderPublications = []) {
 if(!Array.isArray(retiredPlaceholderPublications))throw Error('release.retirement.invalid-policy');
 const retired=new Map();
 for(const record of retiredPlaceholderPublications){
  if(record?.version!=='999.0.0'||!/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(record.sourceCommit||'')||!/^sha512-[A-Za-z0-9+/=]+$/.test(record.integrity||'')||Buffer.from(record.integrity.slice(7),'base64').length!==64||!String(record.reason||'').trim()||retired.has(record.version))throw Error('release.retirement.invalid-policy');
  const published=metadata?.versions?.[record.version];
  // A genuinely absent (e.g. subsequently unpublished) placeholder is still a
  // historical source fence; it is never eligible for version reuse.
  if(published&&(published.version!==record.version||(published.tiinexRelease?.sourceCommit||published.gitHead)!==record.sourceCommit||published.dist?.integrity!==record.integrity))throw Error('release.retirement.registry-receipt-mismatch');
  retired.set(record.version,record);
 }
 const stable=Object.values(metadata?.versions||{}).filter(v=>!parseSemver(v.version).prerelease);
 if(stable.some(v=>parseSemver(v.version).major===999&&!retired.has(v.version)))throw Error('release.placeholder-publication-requires-explicit-recovery');
 const eligible=stable.filter(v=>!retired.has(v.version)).sort((a,b)=>compareVersion(a.version,b.version));
 return {eligible, latest:eligible.at(-1), retired:[...retired.values()]};
}
export function releasePlan({pkg,metadata,sourceCommit,messages=[],previousPackage=null,retiredPlaceholderPublications=[]}) {
 if(!/^@tiinex\/[a-z0-9-]+$/.test(pkg.name)||pkg.private===true)throw Error('release.package.invalid');
 if(!/^[a-f0-9]{40,64}$/.test(sourceCommit))throw Error('release.source-commit.required');
 if(parseSemver(pkg.version).major===999)throw Error('release.placeholder-source-version');
 const frontier=releaseRegistryFrontier(metadata,retiredPlaceholderPublications);
 if(frontier.retired.some(v=>v.sourceCommit===sourceCommit))throw Error('release.retirement.source-ancestry-required');
 const done=frontier.eligible.find(v=>(v.tiinexRelease?.sourceCommit||v.gitHead)===sourceCommit);
 if(done)return {policy:RELEASE_POLICY,action:'skip',reason:'source-already-published',version:done.version,sourceCommit};
 const last=frontier.latest;const floor=stableVersion(pkg.version);
 let decision;
 if(!last)decision={bump:'bootstrap',rawSeverity:'bootstrap',targetVersion:floor,reasons:['First stable version: explicit source package floor.']};
 else decision=recommendRelease({currentVersion:last.version,previousVersion:last.version,previousPackage:previousPackage||last,currentPackage:pkg,commitMessages:messages});
 if(compareVersion(floor,decision.targetVersion)>0){decision={...decision,targetVersion:floor,reasons:[...decision.reasons,'Source package version explicitly raises the minimum release version.']};}
 if(parseSemver(decision.targetVersion).major===999||frontier.retired.some(v=>v.version===decision.targetVersion)||metadata?.versions?.[decision.targetVersion])throw Error('release.version.collision');
 return {policy:RELEASE_POLICY,action:'publish',name:pkg.name,version:decision.targetVersion,previousVersion:last?.version||null,previousCommit:last?.tiinexRelease?.sourceCommit||last?.gitHead||null,sourceCommit,decision};
}
export function publishedArchiveState(metadata,{version,integrity}) {
 const published=metadata?.versions?.[version];
 if(!published)return {status:'absent',published:null};
 if(published.dist?.integrity!==integrity)return {status:'collision',published};
 return {status:'exact',published};
}
export function assertPublishContext(env,repository) {
 if(env.GITHUB_ACTIONS!=='true'||!['push','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME)||env.GITHUB_REF!=='refs/heads/master'||env.GITHUB_REPOSITORY!==repository)throw Error('release.master-only: publishing requires this repository on refs/heads/master');
 if(env.TIINEX_ENABLE_NPM_PUBLISH!=='true')throw Error('release.not-enabled');
}
export async function readRegistry(name,{fetcher=globalThis.fetch,attempts=1,retryDelayMs=250,sleeper=(ms)=>new Promise(resolve=>setTimeout(resolve,ms))}={}) {
 const count=Math.max(1,Number.isInteger(attempts)?attempts:1);
 for(let attempt=1;attempt<=count;attempt+=1){
  const response=await fetcher(`https://registry.npmjs.org/${encodeURIComponent(name)}`,{headers:{Accept:'application/json','Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});
  if(response.status===404){
   if(attempt<count){await sleeper(Math.max(0,retryDelayMs)*attempt);continue;}
   return {name,versions:{}};
  }
  if(!response.ok)throw Error(`release.registry.failure:${response.status}`);
  const data=await response.json();if(data.name!==name||!data.versions||typeof data.versions!=='object')throw Error('release.registry.invalid-response');return data;
 }
 return {name,versions:{}};
}
