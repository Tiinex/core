// Authoring-time surface validation. Does NOT reclassify historic Reduction records,
// establish source publication, or authorize destructive Reduction.
const WORKSPACE = /^- ([a-z][a-z0-9-]*)$/;
const GIT_SOURCE = /^  - \[([^\]]+)\]\((https:\/\/github\.com\/[^\s)]+)\)$/;
// The sole historical alias is an exact repository identity, not a slug alias
// for every owner. Ordinary grouping is a syntax convention only.
const REPOSITORY_WORKSPACE = Object.freeze({ 'tiinex/extension-vscode': 'vscode' });
const GIT_BLOB = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]+)\/blob\/([0-9a-f]{40})\/(\.topics\/[^\s)#?%\\]+)$/;

export function parseReductionGitPermalink(value = '') {
  const match = String(value).match(GIT_BLOB);
  if (!match) return null;
  const [, owner, repo, commit, sourcePath] = match;
  if (repo === '.' || repo === '..' || sourcePath.split('/').some(part => !part || part === '.' || part === '..' || /[\x00-\x1f\x7f]/.test(part))) return null;
  const repository = `${owner}/${repo}`;
  return Object.freeze({ repository, commit, path: sourcePath, permalink: String(value) });
}

function conventionalWorkspace(repository) {
  const key = repository.toLowerCase();
  return Object.hasOwn(REPOSITORY_WORKSPACE, key) ? REPOSITORY_WORKSPACE[key] : key.split('/')[1];
}
const CARRIER_LOCATOR = /^([A-Za-z0-9_.-]+\.handoff-package\.zip)::([a-z][a-z0-9-]*)::(\.topics\/[^`\s]+)$/;
export function parseReductionCarrierLocator(value = '') {
  const match=String(value).match(CARRIER_LOCATOR);
  if(!match)return null;
  const [,carrier,workspace,sourcePath]=match;
  if(sourcePath.split('/').some(part=>!part||part==='.'||part==='..'||/[\\:#?%\x00-\x1f\x7f]/.test(part)))return null;
  return Object.freeze({carrier,workspace,path:sourcePath,locator:String(value)});
}
const CARRIER_SOURCE = /^  - Source: `([^`]+)`$/;
const RUNTIME_SOURCE = /^  - Source: `runtime::([a-zA-Z0-9_.:/-]+)`$/;
const C14N = /^    - sha256-base64url-c14n-v2: `([A-Za-z0-9_-]{43})`$/;
const RAW = /^    - sha256: `([a-f0-9]{64})`$/;

export function qualifyReductionSourceContext(markdown = '') {
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const indices = lines.flatMap((line, index) => line === '## Source Context' ? [index] : []);
  const findings = [];
  if (indices.length !== 1) return Object.freeze({ qualified: false, findings: Object.freeze(['source-context-heading-not-unique']), sourceCount: 0, gitSources: Object.freeze([]), gitTargets: Object.freeze([]), carrierSources:Object.freeze([]) });
  const start = indices[0] + 1;
  let end = lines.length;
  for (let i = start; i < lines.length; i++) if (/^#{1,2} /.test(lines[i]) || lines[i] === '---') { end = i; break; }
  let group = ''; let pending = null; let count = 0;
  const gitSources = [], carrierSources=[], carrierTargets=new Set();
  const gitTargets = new Set();
  for (let i = start; i < end; i++) {
    const value = lines[i];
    if (!value.trim()) continue;
    const groupMatch = value.match(WORKSPACE);
    if (groupMatch) {
      if (pending) findings.push(`source-${pending.line}-missing-integrity`);
      group = groupMatch[1]; pending = null; continue;
    }
    const git = value.match(GIT_SOURCE);
    if (git) {
      if (gitTargets.has(git[2])) findings.push(`line-${i + 1}-duplicate-git-source`);
      gitTargets.add(git[2]);
    }
    const locator = git ? parseReductionGitPermalink(git[2]) : null;
    if (locator) {
      if (pending) findings.push(`source-${pending.line}-missing-integrity`);
      const [, label] = git;
      const sourcePath = locator.path;
      if (!group || group === 'carrier-only' || group === 'runtime' || group !== conventionalWorkspace(locator.repository)) findings.push(`line-${i + 1}-workspace-mismatch`);
      if (label !== sourcePath.split('/').pop()) findings.push(`line-${i + 1}-label-path-mismatch`);
      pending = { line: i + 1, kind: sourcePath.endsWith('.trace.md') || sourcePath.endsWith('.schema.md') ? 'trace' : 'binary', git: { ...locator, label, workspace: group } };
      count++; continue;
    }
    const carrier = parseReductionCarrierLocator(value.match(CARRIER_SOURCE)?.[1]);
    if (carrier) {
      if (pending) findings.push(`source-${pending.line}-missing-integrity`);
      if (group !== 'carrier-only') findings.push(`line-${i + 1}-carrier-group-required`);
      // The declared exact carrier entry and hash remain source assertions: Tooling
      // cannot infer that any unprovided carrier is available or verified.
      if(carrierTargets.has(carrier.locator))findings.push(`line-${i+1}-duplicate-carrier-source`);
      carrierTargets.add(carrier.locator);
      pending = { line: i + 1, kind: 'carrier', carrier }; count++;continue;
    }
    const runtime = value.match(RUNTIME_SOURCE);
    if (runtime) {
      if (pending) findings.push(`source-${pending.line}-missing-integrity`);
      if (group !== 'runtime') findings.push(`line-${i + 1}-runtime-group-required`);
      pending = {line: i + 1, kind: 'runtime'}; count++; continue;
    }
    const c14n = value.match(C14N);
    const raw = value.match(RAW);
    if (c14n || raw) {
      if (!pending) { findings.push(`line-${i + 1}-orphan-integrity`); continue; }
      if (pending.kind === 'trace' && !c14n) findings.push(`line-${i + 1}-trace-requires-c14n`);
      if (pending.kind === 'binary' && !raw) findings.push(`line-${i + 1}-binary-requires-sha256`);
      if (pending.kind === 'carrier' && !raw) findings.push(`line-${i + 1}-carrier-requires-raw-sha256`);
      if (pending.kind === 'runtime' && !raw) findings.push(`line-${i + 1}-runtime-requires-raw-sha256`);
      if (pending.git) gitSources.push(Object.freeze({ ...pending.git, integrity: Object.freeze({ method: c14n ? 'sha256-base64url-c14n-v2' : 'sha256', value: (c14n || raw)[1] }) }));
      if(pending.carrier)carrierSources.push(Object.freeze({...pending.carrier,integrity:Object.freeze({method:c14n?'sha256-base64url-c14n-v2':'sha256',value:(c14n||raw)[1]})}));
      pending = null; continue;
    }
    findings.push(`line-${i + 1}-unrecognized-source`);
  }
  if (pending) findings.push(`source-${pending.line}-missing-integrity`);
  if (count === 0) findings.push('no-qualified-locators');
  return Object.freeze({ qualified: findings.length === 0, findings: Object.freeze(findings), sourceCount: count, gitSources: Object.freeze(gitSources), gitTargets: Object.freeze([...gitTargets]), carrierSources:Object.freeze(carrierSources), boundary: 'Syntax validation only: does not fetch or re-hash published or carrier-only material, decide retention, validate semantic Source ownership, or authorize deletion.' });
}
