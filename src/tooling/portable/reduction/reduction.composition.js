import { portableFinding } from '../findings.js';
import { qualifyReductionSourceContext } from './reduction.sourceContext.js';
import { inspectPortableLineageIntegrity } from '../lineage/lineage.integrity.plan.js';
import {
  PORTABLE_REDUCTION_COMPOSITION_SCHEMA_ID,
  identity,
  linkPath,
  locatorForRecord,
  locatorFromValue,
  markdownLinks,
  normalizePath,
  qualifyRecord,
  qualifyReductionGitSourceBinding, qualifyReductionCarrierSourceBinding,
  isReductionFamilySchemaId,
  qualifyReductionFamilyRecord,
  resolveUniqueRecord,
  safeCode,
  sectionText,
  sha256Text,
  sameImmutableLocatorIdentity,
  locatorVerifiesRecord,
  stableJson
} from './reduction.shared.js';

const MAX_COMPOSITION_NODES = 128;

export function projectReductionComposition(input = {}, material = {}) {
  const records = material.records || [];
  const requestedPath = normalizePath(input.reductionArtifactPath || input.reductionArtifact || input.reduction || '');
  const rootResolution = resolveUniqueRecord(records, requestedPath);
  const root = rootResolution.record;
  const findings = [];
  const blockers = [];
  const missingEvidence = [];
  const ambiguities = [];
  const nodes = new Map();
  const hops = [];
  const sourceReferences = normalizeSourceReferences(input.compositionSources || input.sourceReferences || input.reductionSources || []);
  const immutableSources = normalizeList(input.immutableSources || input.sources || []);
  const carrierRecords=Array.isArray(input.carrierRecords)?input.carrierRecords:[];
  const carrierProofs=new Set(immutableSources.map(locatorFromValue).filter(l=>l.provider==='handoff-carrier'&&l.contentQualified).map(l=>graphNodeId(l.path,l)));
  const carrierScopes=new Map();
  for(const record of carrierRecords){
    const locator=locatorFromValue(record.recoveryLocator || {});
    if(!locator.contentQualified||locator.provider!=='handoff-carrier'||!carrierProofs.has(graphNodeId(locator.path,locator))||!locatorVerifiesRecord(locator,record))continue;
    const key=carrierScopeId(locator), scope=carrierScopes.get(key)||[];
    scope.push(record);carrierScopes.set(key,scope);
  }
  const historicalHealth=new Map();
  const lossFacts = normalizeList(input.lossFacts || input.loss || []);

  if (!root) missingEvidence.push(issue(rootResolution.state === 'ambiguous' ? 'reduction-artifact-ambiguous' : 'reduction-artifact-missing', requestedPath || '(empty)'));
  else if (!isReductionFamilySchemaId(root.schemaId || '')) blockers.push(issue('reduction-schema-mismatch', String(root.schemaId || 'missing')));

  const rootQualification = root ? qualifyReductionFamilyRecord(root, records) : null;
  if (root && !rootQualification.qualified) missingEvidence.push(issue('reduction-unqualified', rootQualification.reasons.join(', ')));

  if (root && rootQualification.qualified) visitReduction(root, [], 0);

  const rootNodeId = graphNodeId(root?.path || requestedPath);
  const orderedNodes = [...nodes.values()].sort((a, b) => a.nodeId.localeCompare(b.nodeId));
  const orderedHops = [...hops].sort((a, b) => `${a.fromNodeId}|${a.toNodeId}`.localeCompare(`${b.fromNodeId}|${b.toNodeId}`));
  const inheritedLoss = inheritedLossProjection(rootNodeId, orderedNodes, orderedHops);
  const rootLoss = root ? lossProjectionFor(root, lossFacts) : null;
  const knownLoss = [rootLoss, ...inheritedLoss].filter((item) => item && item.state === 'known-irrecoverable');
  const unresolvedLoss = [rootLoss, ...inheritedLoss].filter((item) => item && item.state === 'unresolved');
  const terminalSources = orderedNodes.filter((node) => node.kind !== 'reduction' && !orderedHops.some((hop) => hop.fromNodeId === node.nodeId));
  const unrecoverableTerminal = terminalSources.filter((node) => node.recovery?.qualified !== true);

  if (unrecoverableTerminal.length) missingEvidence.push(issue('immutable-source-recovery-unresolved', unrecoverableTerminal.map((item) => item.path).join(', ')));
  if (unresolvedLoss.length) ambiguities.push(issue('reduction-loss-unresolved', unresolvedLoss.map((item) => item.target).join(', ')));
  if (nodes.size >= MAX_COMPOSITION_NODES) ambiguities.push(issue('composition-node-limit-reached', String(MAX_COMPOSITION_NODES)));

  const state = blockers.length ? 'blocked'
    : missingEvidence.length || ambiguities.length ? 'unresolved'
      : knownLoss.length ? 'qualified-with-known-loss'
        : rootQualification?.qualified ? 'qualified' : 'unresolved';
  const expansionState = blockers.length ? 'blocked'
    : missingEvidence.length || ambiguities.length ? 'unresolved'
      : knownLoss.length ? 'known-loss'
        : rootQualification?.qualified ? 'qualified-navigation' : 'unresolved';

  for (const item of blockers) findings.push(portableFinding('error', `portable.reduction-composition.${safeCode(item.code)}`, item.detail, { ref: requestedPath }));
  for (const item of missingEvidence) findings.push(portableFinding('warning', `portable.reduction-composition.${safeCode(item.code)}`, item.detail, { ref: requestedPath }));
  for (const item of ambiguities) findings.push(portableFinding('warning', `portable.reduction-composition.${safeCode(item.code)}`, item.detail, { ref: requestedPath }));

  const projection = Object.freeze({
    schema: PORTABLE_REDUCTION_COMPOSITION_SCHEMA_ID,
    state,
    currentReduction: root ? Object.freeze({ ...identity(root), nodeId: rootNodeId, digest: sha256Text(root.markdown || ''), qualification: rootQualification }) : null,
    immediateSources: Object.freeze(orderedHops.filter((hop) => hop.fromNodeId === rootNodeId)),
    hops: Object.freeze(orderedHops),
    nodes: Object.freeze(orderedNodes),
    carryForward: root ? Object.freeze({ local: sectionText(root.markdown || '', 'Carry-Forward State'), basis: 'exact-qualified-reduction-body-section' }) : null,
    lossAndUncertainty: Object.freeze({ local: rootLoss, inherited: Object.freeze(inheritedLoss), knownIrrecoverable: Object.freeze(knownLoss), unresolved: Object.freeze(unresolvedLoss) }),
    expansion: Object.freeze({
      state: expansionState,
      terminalSources: Object.freeze(terminalSources.map((item) => Object.freeze({ path: item.path, nodeId: item.nodeId, recovery: item.recovery }))),
      knownLoss: Object.freeze(knownLoss),
      ambiguities: Object.freeze(ambiguities),
      missingEvidence: Object.freeze(missingEvidence),
      boundary: 'Deterministic navigation follows explicit qualified Source Context/source-reference edges. It never reconstructs omitted bytes from a Reduction alone.'
    }),
    qualificationBasis: Object.freeze({ reduction: rootQualification, sourceEdges: 'explicit Source Context links or explicit qualified sourceReferences only', sourceQualification: 'each loaded source is independently audited; downstream qualification never repairs an upstream source' }),
    blockers: Object.freeze(blockers),
    missingEvidence: Object.freeze(missingEvidence),
    ambiguities: Object.freeze(ambiguities),
    fingerprint: sha256Text(stableJson({ root: root ? sha256Text(root.markdown || '') : '', hops: orderedHops.map((hop) => ({ from: hop.fromNodeId, to: hop.toNodeId, relationQualification: hop.relationQualification })), nodes: orderedNodes.map((node) => ({ nodeId: node.nodeId, path: node.path, digest: node.digest, qualification: node.qualification?.state, recovery: node.recovery })) })),
    boundary: Object.freeze({
      adapterNeutral: true,
      ordinaryReductionAuthorityOnly: true,
      sourceMutation: false,
      destructiveApplyAuthorized: false,
      taskCompletionAuthority: false,
      releaseReadinessAuthority: false,
      placementIsNotSourceAuthority: true,
      downstreamValidationRepairsUpstream: false
    })
  });
  return Object.freeze({ ...projection, findings: Object.freeze(findings) });

  function visitReduction(record, stack, depth, scopeRecords=records, historicalLocator=null) {
    const recordPath = normalizePath(record.path || '');
    const nodeId = graphNodeId(recordPath, historicalLocator);
    if (depth >= MAX_COMPOSITION_NODES) { ambiguities.push(issue('composition-node-limit-reached', String(MAX_COMPOSITION_NODES))); return; }
    if (stack.includes(nodeId)) { ambiguities.push(issue('reduction-source-cycle', [...stack, nodeId].join(' -> '))); return; }
    const qualification = historicalLocator ? qualifyHistoricalReduction(record,scopeRecords,historicalLocator) : qualifyReductionFamilyRecord(record, scopeRecords);
    const loss = lossProjectionFor(record, lossFacts, historicalLocator);
    const recovery = historicalLocator || locatorForRecord(record, immutableSources);
    putNode(record, 'reduction', qualification, recovery, loss, nodeId);
    if (!qualification.qualified) { missingEvidence.push(issue('upstream-reduction-unqualified', `${recordPath}: ${qualification.reasons.join(', ')}`)); return; }
    const references = sourceReferencesFor(record, historicalLocator ? [] : sourceReferences);
    for (const reference of references) {
      const targetPath = normalizePath(reference.path || linkPath(reference.target || ''));
      // New grouped Git sources retain their full declaration. A relative path
      // or same basename in another Workspace is not recovery evidence.
      if (reference.groupedGit && reference.qualification !== 'qualified') {
        missingEvidence.push(issue('source-context-unqualified', `${recordPath} -> ${reference.target}`));
        continue;
      }
      // Carrier members are exact historical versions, not a mutable local
      // path alias. A matching local member is enough before apply; after
      // apply, use the separately supplied verified historical member.
      if(reference.carrierSource){
        const declared=reference.carrierSource;
        if(reference.qualification!=='qualified'){missingEvidence.push(issue('source-context-unqualified',reference.target));continue;}
        const locators=immutableSources.map(locatorFromValue).filter(l=>sameImmutableLocatorIdentity(l,locatorFromValue(declared.locator))&&l.contentQualified);
        if(locators.length!==1){missingEvidence.push(issue('carrier-source-content-unverified',declared.locator));continue;}
        const locator=locators[0];
        // A byte-identical local record is not a historical Parent scope.
        // Select the member from its verified carrier/archive/Workspace only.
        const context=carrierScopes.get(carrierScopeId(locator))||[];
        const matches=context.filter(item=>sameImmutableLocatorIdentity(locator,locatorFromValue(item.recoveryLocator || {}))&&qualifyReductionCarrierSourceBinding(declared,locator,item).qualified);
        if(matches.length!==1){missingEvidence.push(issue('carrier-source-content-unverified',declared.locator));continue;}
        const source=matches[0];
        const sourcePath=normalizePath(source.path||'');
        const sourceNodeId=graphNodeId(sourcePath,locator);
        const isReduction=isReductionFamilySchemaId(source.schemaId||'');
        const qualified=isReduction?qualifyHistoricalReduction(source,context,locator):qualifyRecord(source);
        putNode(source,isReduction?'reduction':'material',qualified,locator,isReduction?lossProjectionFor(source,lossFacts,locator):null,sourceNodeId);
        hops.push(hop(recordPath,sourcePath,reference,isReduction?'reduction':'material',qualified.qualified?'qualified':'unresolved',nodeId,sourceNodeId));
        if(!qualified.qualified){missingEvidence.push(issue(isReduction?'upstream-reduction-unqualified':'immediate-source-unqualified',`${declared.locator}: ${qualified.reasons.join(', ')}`));continue;}
        if(isReduction)visitReduction(source,[...stack,nodeId],depth+1,context,locator);
        continue;
      }
      const candidates = reference.gitSource ? scopeRecords.filter(item => {
        const source = reference.gitSource;
        return item.path === source.path || item.path === `${source.workspace}/${source.path}`;
      }) : null;
      const resolution = candidates ? { state: candidates.length > 1 ? 'ambiguous' : candidates.length ? 'exact' : 'missing', record: candidates.length === 1 ? candidates[0] : null } : resolveUniqueRecord(scopeRecords, targetPath);
      if (resolution.state === 'ambiguous') { ambiguities.push(issue('immediate-source-ambiguous', `${recordPath} -> ${targetPath}`)); continue; }
      if (!resolution.record) {
        const locator = locatorFromValue(reference.target || reference.locator || reference);
        if (!locator.qualified) { missingEvidence.push(issue('immediate-source-missing', `${recordPath} -> ${targetPath || reference.target || '(empty)'}`)); continue; }
        // An external URL is a navigation address, not verified source bytes.
        const externalPath = reference.gitSource ? locator.permalink : normalizePath(locator.path);
        putExternalNode(externalPath, locator, reference);
        if (reference.gitSource) missingEvidence.push(issue('source-immutable-content-unverified', locator.permalink));
        hops.push(hop(recordPath, externalPath, reference, 'material', reference.gitSource ? 'unresolved' : 'qualified-external-immutable', nodeId, graphNodeId(externalPath)));
        continue;
      }
      const source = resolution.record;
      const sourcePath = normalizePath(source.path || '');
      const relationQualification = reference.qualification === 'unresolved' ? 'unresolved' : 'qualified';
      if (relationQualification !== 'qualified') { ambiguities.push(issue('source-edge-unqualified', `${recordPath} -> ${sourcePath}`)); continue; }
      const isReduction = isReductionFamilySchemaId(source.schemaId || '');
      const qualificationResult = isReduction ? (historicalLocator ? qualifyHistoricalReduction(source,scopeRecords,locatorFromValue(source.recoveryLocator||{})) : qualifyReductionFamilyRecord(source, scopeRecords)) : qualifyRecord(source);
      const scopedLocator = historicalLocator ? locatorFromValue(source.recoveryLocator || {}) : null;
      const locator = reference.gitSource ? locatorForRecord(source, immutableSources) : scopedLocator || locatorForRecord(source, immutableSources);
      if(scopedLocator && (!sameCarrierScope(historicalLocator,scopedLocator)||!locatorVerifiesRecord(scopedLocator,source))){missingEvidence.push(issue('carrier-source-content-unverified',sourcePath));continue;}
      const sourceNodeId = graphNodeId(sourcePath, scopedLocator);
      if (reference.gitSource) {
        const binding = qualifyReductionGitSourceBinding(reference.gitSource, locator, source);
        if (!binding.qualified) { missingEvidence.push(issue(binding.reason, `${recordPath} -> ${reference.target}`)); continue; }
        const prior = nodes.get(sourceNodeId);
        if (prior && (!sameImmutableLocatorIdentity(prior.recovery, locator) || prior.recovery?.workspace !== locator.workspace)) {
          ambiguities.push(issue('source-identity-collision', `${recordPath} -> ${sourcePath}`)); continue;
        }
      }
      const sourceLoss = isReduction ? lossProjectionFor(source, lossFacts, scopedLocator) : null;
      putNode(source, isReduction ? 'reduction' : 'material', qualificationResult, locator, sourceLoss, sourceNodeId);
      hops.push(hop(recordPath, sourcePath, reference, isReduction ? 'reduction' : 'material', qualificationResult.qualified ? 'qualified' : 'unresolved', nodeId, sourceNodeId));
      if (!qualificationResult.qualified) {
        missingEvidence.push(issue(isReduction ? 'upstream-reduction-unqualified' : 'immediate-source-unqualified', `${sourcePath}: ${(qualificationResult.reasons || []).join(', ')}`));
        continue;
      }
      if (isReduction) visitReduction(source, [...stack, nodeId], depth + 1, scopeRecords, scopedLocator);
    }
  }

  function qualifyHistoricalReduction(record,scope,locator){
    const base=qualifyReductionFamilyRecord(record,scope);
    if(!base.qualified)return base;
    const key=carrierScopeId(locator);
    if(!historicalHealth.has(key))historicalHealth.set(key,new Map(inspectPortableLineageIntegrity({records:scope}).artifacts.map(a=>[a.path,a.state])));
    if(historicalHealth.get(key).get(record.path)==='healthy')return base;
    return Object.freeze({...base,qualified:false,state:'unresolved',reasons:Object.freeze([...base.reasons,'historical-reduction-parent-integrity-unqualified'])});
  }
  function putNode(record, kind, qualification, recovery, loss, nodeId) {
    const recordPath = normalizePath(record.path || '');
    if (!recordPath || nodes.has(nodeId)) return;
    nodes.set(nodeId, Object.freeze({
      ...identity(record),
      path: recordPath,
      nodeId,
      kind,
      digest: sha256Text(record.markdown || ''),
      qualification,
      recovery,
      carryForward: kind === 'reduction' ? sectionText(record.markdown || '', 'Carry-Forward State') : '',
      lossAndUncertainty: kind === 'reduction' ? Object.freeze({ declared: sectionText(record.markdown || '', 'Loss And Uncertainty'), fact: loss }) : null
    }));
  }
  function putExternalNode(externalPath, locator, reference) {
    const nodeId=graphNodeId(externalPath);
    if (nodes.has(nodeId)) return;
    nodes.set(nodeId, Object.freeze({ nodeId, id: externalPath, path: externalPath, title: reference.label || externalPath, schemaId: '', kind: 'material', digest: locator.digest || '', qualification: Object.freeze({ state: reference.gitSource ? 'unresolved' : 'qualified', qualified: !reference.gitSource, reasons: Object.freeze(reference.gitSource ? ['source-immutable-content-unverified'] : []) }), recovery: locator, carryForward: '', lossAndUncertainty: null }));
  }
}

function sourceReferencesFor(record = {}, explicit = []) {
  const recordPath = normalizePath(record.path || '');
  const supplied = explicit.filter((item) => sameKey(item.from || item.reduction || item.currentReduction || '', recordPath));
  const context = qualifyReductionSourceContext(record.markdown || '');
  const declaredGit = new Map(context.gitSources.map(source => [source.permalink, source]));
  const groupedGitTargets = new Set(context.gitTargets);
  const fromMarkdown = markdownLinks(sectionText(record.markdown || '', 'Source Context')).map((link) => {
    const gitSource = declaredGit.get(link.target);
    const groupedGit = groupedGitTargets.has(link.target);
    return Object.freeze({ ...link, from: recordPath, qualification: groupedGit && (!gitSource || !context.qualified) ? 'unresolved' : 'qualified', basis: 'explicit-qualified-reduction-source-context-link', groupedGit, ...(gitSource ? { gitSource } : {}) });
  });
  // Preserve the declaration's grouping and digest even when an explicit
  // reference to the same target was supplied. No caller path hint can replace it.
  const carrierReferences=(context.carrierSources||[]).map(source=>Object.freeze({from:recordPath,target:source.locator,path:source.path,label:source.path.split('/').pop(),qualification:context.qualified?'qualified':'unresolved',basis:'explicit-carrier-source-context',carrierSource:source}));
  const carrierTargets=new Set(carrierReferences.map(item=>item.target));
  const merged = [...fromMarkdown.filter(item => item.groupedGit), ...carrierReferences, ...supplied.filter(item => !groupedGitTargets.has(item.target)&&!carrierTargets.has(item.target)), ...fromMarkdown.filter(item => !item.groupedGit&&!carrierTargets.has(item.target))];
  const seen = new Set();
  return merged.filter((item) => {
    const key = `${normalizePath(item.path || linkPath(item.target || ''))}|${String(item.target || '')}`;
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  });
}

function normalizeSourceReferences(value) {
  return normalizeList(value).map((item) => typeof item === 'string'
    ? Object.freeze({ from: '', target: item, path: linkPath(item), qualification: 'unresolved', basis: '' })
    : Object.freeze({
      from: normalizePath(item.from || item.reduction || item.currentReduction || ''),
      target: String(item.target || item.source || item.reference || item.path || ''),
      path: normalizePath(item.path || linkPath(item.target || item.source || item.reference || '')),
      label: String(item.label || ''),
      qualification: String(item.qualification || item.semanticState || 'qualified'),
      basis: item.basis || '',
      locator: item.locator || null
    }));
}

function lossProjectionFor(record = {}, facts = [], historicalLocator=null) {
  const target = historicalLocator?.locator || normalizePath(record.path || '');
  const matches = facts.filter((item) => historicalLocator ? (item.target || item.reduction || item.path || '')===target : sameKey(item.target || item.reduction || item.path || '', target));
  const declared = sectionText(record.markdown || '', 'Loss And Uncertainty');
  if (matches.length !== 1) return Object.freeze({ target, state: matches.length > 1 ? 'unresolved' : 'declared-unclassified', qualification: matches.length > 1 ? 'unresolved' : 'declared-only', detail: declared, basis: matches.length > 1 ? 'multiple normalized loss facts' : 'exact Reduction Loss And Uncertainty body retained without lexical interpretation' });
  const fact = matches[0];
  const state = String(fact.state || fact.lossState || 'unresolved');
  const qualified = String(fact.qualification || fact.semanticState || '') === 'qualified' && nonEmptyBasis(fact.basis);
  return Object.freeze({ target, state: qualified ? state : 'unresolved', qualification: qualified ? 'qualified' : 'unresolved', detail: String(fact.detail || declared), basis: fact.basis || '' });
}

function inheritedLossProjection(rootNodeId, nodes, hops) {
  const descendants = new Set();
  const queue = [rootNodeId];
  while (queue.length) {
    const current = queue.shift();
    for (const hop of hops.filter((item) => item.fromNodeId === current)) {
      if (descendants.has(hop.toNodeId)) continue;
      descendants.add(hop.toNodeId); queue.push(hop.toNodeId);
    }
  }
  return nodes.filter((node) => descendants.has(node.nodeId) && node.kind === 'reduction' && node.lossAndUncertainty?.fact).map((node) => node.lossAndUncertainty.fact);
}

function hop(from, to, reference, kind, sourceQualification, fromNodeId, toNodeId) {
  return Object.freeze({
    from: normalizePath(from), to: normalizePath(to), fromNodeId, toNodeId, sourceKind: kind,
    relationQualification: String(reference.qualification || 'qualified') === 'qualified' ? 'qualified' : 'unresolved',
    sourceQualification,
    basis: reference.basis || 'explicit qualified Source Context link',
    target: String(reference.target || reference.path || '')
  });
}

// Path is a display/navigation coordinate; a verified historical version is a
// different graph identity even when its path or content matches local material.
function graphNodeId(p, locator=null) {
  return stableJson(locator ? ['carrier',locator.carrier,locator.carrierSha256,locator.workspace,locator.archiveSha256,locator.path,locator.digest] : ['local',normalizePath(p)]);
}
function carrierScopeId(locator){return stableJson([locator.carrier,locator.carrierSha256,locator.workspace,locator.archiveSha256]);}
function sameCarrierScope(a,b) {
  return Boolean(a?.contentQualified&&b?.contentQualified&&a.provider==='handoff-carrier'&&b.provider==='handoff-carrier'&&a.carrier===b.carrier&&a.carrierSha256===b.carrierSha256&&a.workspace===b.workspace&&a.archiveSha256===b.archiveSha256);
}

function issue(code, detail) { return Object.freeze({ code: String(code), detail: String(detail || '') }); }
function normalizeList(value) { return Array.isArray(value) ? value : value && typeof value === 'object' ? Object.entries(value).map(([target, item]) => typeof item === 'object' && item !== null ? ({ target, ...item }) : ({ target, state: item })) : []; }
function sameKey(a, b) { const left = normalizePath(a); const right = normalizePath(b); return Boolean(left && right && (left === right || left.endsWith(`/${right}`) || right.endsWith(`/${left}`))); }
function nonEmptyBasis(value) { return Array.isArray(value) ? value.length > 0 : typeof value === 'string' ? Boolean(value.trim()) : Boolean(value && typeof value === 'object' && Object.keys(value).length); }
