import { openPortableSession, restorePortableSession, serializePortableSession } from './session/portable.session.js';
import { createPortableCheckpoint, restorePortableCheckpoint } from './checkpoint/portable.checkpoint.js';
import { buildPortableRuntimePackage, inspectPortableRuntimePackage, rehydratePortableRuntimePackage, roundTripPortableRuntimePackage } from './package/runtime.package.js';
import { acceptPortablePublicationResult, planPortablePublication } from './publication/runtime.publication.js';
import { manufactureRecipientRelativeHandoffPackage } from './handoff/manufacture.js';
import { projectHandoffCarrierOutputFromPackage, projectHandoffCarrierOutputCollision, projectHandoffCarrierTransportName } from './handoff/carrierProjection.js';
import { orientColdConsumerFromHandoffPackage } from './handoff/coldConsumerEntrypoint.js';
import { auditHandoffPackageContextCarriage } from './handoff/contextAudit.js';
import { projectPortableWorkspaceLandingPlan } from './handoff/workspaceLandingPlan.js';
import { auditPortableRecoveryAcceptance } from './handoff/recoveryAcceptanceAudit.js';
import { projectPortableEditorAssistance } from './editor/editor.assistance.js';
import { projectQualifiedHandoffLeaves } from './handoff/handoffLeafProjection.js';
import { projectPortableAuthoringParent } from './editor/authoring.parent.js';
import { projectQualifiedWorkspacePackageSources } from './handoff/workspacePackageSources.js';
import { projectPortableHandoffAuthoringPlan } from './handoff/handoffAuthoringPlan.js';
import { projectQualifiedHandoffEndpoints } from './handoff/handoffEndpointProjection.js';
import { projectPortableHandoffParticipants } from './handoff/handoffParticipantProjection.js';
import { projectWorkspaceCarrierEntry } from './handoff/workspaceEntryProjection.js';
import { projectPortableTransportCompletion } from './handoff/transportCompletion.js';
import { projectWorkspaceSessionRoles } from './handoff/workspaceSessionRoleProjection.js';
import { projectWorkspacePartyCatalog } from './handoff/workspacePartyCatalog.js';
import { projectPortableOperatorContext } from './handoff/operatorContextProjection.js';
import { projectPortableStagedValidation } from './editor/staged.validation.js';
import { projectHandoffCarrierMajorFrontier } from './handoff/carrierMajorFrontier.js';
import { projectHandoffCarrierMajorAllocation } from './handoff/carrierMajorAllocation.js';

export function createPortablePackageOperationEntries({ operation, wrapPortableResult, sessionOperationResult }) {
  return Object.freeze({
  'create-checkpoint': operation({
    name: 'create-checkpoint',
    description: 'Create a recoverable explicit portable session checkpoint. This is not a canonical Tiinex handoff artifact.',
    safety: 'local-state',
    inputSchema: 'tiinex.portable.checkpoint.create.request.v1',
    handler: (input = {}, options = {}) => wrapPortableResult('create-checkpoint', createPortableCheckpoint(input, options))
  }),
  'restore-checkpoint': operation({
    name: 'restore-checkpoint',
    description: 'Verify and restore a portable checkpoint while preserving its explicit non-handoff boundary.',
    safety: 'local-state',
    inputSchema: 'tiinex.portable.checkpoint.v1',
    handler: (input = {}) => wrapPortableResult('restore-checkpoint', restorePortableCheckpoint(input))
  }),
  'manufacture-handoff-package': operation({
    name: 'manufacture-handoff-package',
    description: 'Build/verify qualified Handoff packages.',
    safety: 'local-package-result',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}, options = {}) => wrapPortableResult('manufacture-handoff-package', manufactureRecipientRelativeHandoffPackage(input, options))
  }),
  'project-handoff-carrier-output': operation({
    name: 'project-handoff-carrier-output',
    description: 'Regenerate qualified human carrier output.',
    safety: 'read-only',
    inputSchema: 'tiinex.portable.handoff-carrier-output.request.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-carrier-output', projectHandoffCarrierOutputFromPackage(input))
  }),
  'project-handoff-carrier-major-frontier': operation({
    name: 'project-handoff-carrier-major-frontier',
    description: 'Select one qualified same-prefix carrier frontier for explicit Major advancement from host-observed candidate files and Core-projected lineage.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.handoff-carrier-major-frontier.request.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-carrier-major-frontier', projectHandoffCarrierMajorFrontier(input))
  }),
  'project-handoff-carrier-major-allocation': operation({
    name: 'project-handoff-carrier-major-allocation',
    description: 'Allocate the next monotonic carrier Major for a transport prefix from explicit observed filenames; Parent is optional and qualified separately.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.handoff-carrier-major-allocation.request.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-carrier-major-allocation', projectHandoffCarrierMajorAllocation(input))
  }),
  'project-handoff-carrier-transport-name': operation({
    name: 'project-handoff-carrier-transport-name',
    description: 'Project transport-only continuation or Major filenames from explicit transport filenames without consulting carrier lineage.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.handoff-carrier-transport-name.request.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-carrier-transport-name', projectHandoffCarrierTransportName(input))
  }),
  'project-handoff-carrier-output-collision': operation({
    name: 'project-handoff-carrier-output-collision',
    description: 'Project the first free transport-only carrier filename from a Core-qualified base filename plus host-observed destination names.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.handoff-carrier-output-collision.request.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-carrier-output-collision', projectHandoffCarrierOutputCollision(input))
  }),
  'project-workspace-party-catalog': operation({
    name: 'project-workspace-party-catalog',
    description: 'Project shared current Role and Party candidates from exact carried and local Workspace sources, with explicit source qualification and independent endpoint authority.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.workspace-party-catalog.request.v1',
    handler: (input = {}) => wrapPortableResult('project-workspace-party-catalog', projectWorkspacePartyCatalog(input))
  }),
  'project-workspace-session-roles': operation({
    name: 'project-workspace-session-roles',
    description: 'Project current readable Role lineage leaves for Guided Entry session-role selection without creating Handoff endpoint or holder authority.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.workspace-session-role-projection.request.v1',
    handler: (input = {}) => wrapPortableResult('project-workspace-session-roles', projectWorkspaceSessionRoles(input))
  }),
  'project-transport-completion': operation({
    name: 'project-transport-completion',
    description: 'Project an exact, source-qualified, read-only Markdown transport receipt and clipboard text for one selected Handoff route or pointerless carrier. Optionally compose qualified WHAT/WHERE Entries without inventing target Process applicability.',
    safety: 'read-only-projection',
    inputSchema: 'tiinex.portable.transport-completion.request.v1',
    handler: (input = {}) => wrapPortableResult('project-transport-completion', projectPortableTransportCompletion(input))
  }),
  'project-workspace-carrier-entry': operation({
    name: 'project-workspace-carrier-entry',
    description: 'Project qualified reusable WHAT Entries, discovered WHERE Target Entries plus Custom, and render exact reference-first cold-start Entry/Target composition transport text for a qualified pointerless Workspace carrier or qualified routed Handoff carrier.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.workspace-entry-projection.request.v1',
    handler: (input = {}) => wrapPortableResult('project-workspace-carrier-entry', projectWorkspaceCarrierEntry(input))
  }),
  'orient-handoff-package': operation({
    name: 'orient-handoff-package',
    description: 'Verify START/Pointer orientation.',
    safety: 'read-only',
    inputSchema: 'tiinex.portable.handoff-cold-consumer-orientation.request.v1',
    handler: (input = {}) => wrapPortableResult('orient-handoff-package', orientColdConsumerFromHandoffPackage(input))
  }),
  'audit-handoff-package-context': operation({
    name: 'audit-handoff-package-context',
    description: 'Audit recipient package carriage.',
    safety: 'read-only',
    inputSchema: 'tiinex.portable.handoff-context-carriage-audit.request.v1',
    handler: (input = {}) => wrapPortableResult('audit-handoff-package-context', auditHandoffPackageContextCarriage(input))
  }),
  'project-workspace-landing': operation({
    name: 'project-workspace-landing',
    description: 'Project qualified carried Workspaces onto explicit local Git repository facts plus exact target source-byte snapshots, failing closed on any target divergence before extraction or mutation.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.workspace-landing-plan.request.v1',
    handler: (input = {}) => wrapPortableResult('project-workspace-landing', projectPortableWorkspaceLandingPlan(input))
  }),
  'audit-recovery-acceptance': operation({
    name: 'audit-recovery-acceptance',
    description: 'Audit one qualified candidate Recovery carrier against one explicit accepted-basis carrier for complete Workspace re-materialization and unexplained source removals without granting acceptance.',
    safety: 'read-only-mechanical-audit',
    inputSchema: 'tiinex.portable.recovery-acceptance-audit.request.v1',
    handler: (input = {}) => wrapPortableResult('audit-recovery-acceptance', auditPortableRecoveryAcceptance(input))
  }),
  'project-editor-assistance': operation({
    name: 'project-editor-assistance',
    description: 'Project exact shared validator findings, deterministic source locations where provable, and bounded deterministic hygiene repairs for editor hosts.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-editor-assistance', projectPortableEditorAssistance(input))
  }),
  'project-authoring-parent': operation({
    name: 'project-authoring-parent',
    description: 'Project one exactly audited local Tiinex artifact into shared continuation-authoring Parent input without inventing schema-reference qualification.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-authoring-parent', projectPortableAuthoringParent(input))
  }),
  'project-handoff-leaves': operation({
    name: 'project-handoff-leaves',
    description: 'Project currently qualified Handoff leaves from loaded source using exact shared Handoff validation and declared Parent continuity.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-leaves', projectQualifiedHandoffLeaves(input))
  }),
  'project-workspace-package-sources': operation({
    name: 'project-workspace-package-sources',
    description: 'Project exact qualified local Workspace artifacts into explicit package-builder source candidates without manufacturing or creating Workspace authority.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-workspace-package-sources', projectQualifiedWorkspacePackageSources(input))
  }),
  'project-handoff-authoring-plan': operation({
    name: 'project-handoff-authoring-plan',
    description: 'Project the shared root or continuation path allocation for native Handoff authoring from exact local material without creating an artifact.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-authoring-plan', projectPortableHandoffAuthoringPlan(input))
  }),
  'project-handoff-endpoints': operation({
    name: 'project-handoff-endpoints',
    description: 'Project exactly qualified Role/Party artifacts into explicit Handoff endpoint choices with stable Workspace-artifact references and no holder inference.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-endpoints', projectQualifiedHandoffEndpoints(input))
  }),
  'project-handoff-participants': operation({
    name: 'project-handoff-participants',
    description: 'Qualify exactly one Handoff route and project its Core-owned semantic participant authority without manufacturing a package.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-handoff-participants', projectPortableHandoffParticipants(input))
  }),
  'project-operator-context': operation({
    name: 'project-operator-context',
    description: 'Project one explicit multi-root operator context with qualified Workspace identities, Handoff leaves, Role/Party endpoints, and pointerless selection.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-operator-context', projectPortableOperatorContext(input))
  }),
  'project-staged-validation': operation({
    name: 'project-staged-validation',
    description: 'Validate explicit staged Tiinex paths plus only their required local Parent closure and explicit pinned Parent reads without auditing unrelated non-staged artifacts.',
    safety: 'planning-only-read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('project-staged-validation', projectPortableStagedValidation(input))
  }),
  'build-runtime-package': operation({
    name: 'build-runtime-package',
    description: 'Build the current Tiinex/site runtime export-package bundle from loaded and staged material without claiming a locked canonical package schema.',
    safety: 'local-package-result',
    inputSchema: 'tiinex.portable.runtime-package.build.request.v1',
    handler: (input = {}, options = {}) => wrapPortableResult('build-runtime-package', buildPortableRuntimePackage(input, options))
  }),
  'inspect-runtime-package': operation({
    name: 'inspect-runtime-package',
    description: 'Inspect a current runtime export-package bundle through the existing Tiinex/site package implementation.',
    safety: 'read-only',
    inputSchema: 'tiinex.export.package.bundle.v1',
    handler: (input = {}) => wrapPortableResult('inspect-runtime-package', inspectPortableRuntimePackage(input))
  }),
  'rehydrate-runtime-package': operation({
    name: 'rehydrate-runtime-package',
    description: 'Reconstruct the current in-memory runtime package contract from explicitly supplied serialized package files without executing received content.',
    safety: 'read-only',
    inputSchema: 'tiinex.portable.input.v1',
    handler: (input = {}) => wrapPortableResult('rehydrate-runtime-package', rehydratePortableRuntimePackage(input))
  }),
  'roundtrip-runtime-package': operation({
    name: 'roundtrip-runtime-package',
    description: 'Build or inspect, import-plan, apply-plan, and compare the current runtime package contract for a no-GitHub-inference round trip.',
    safety: 'read-only-or-local-package-result',
    inputSchema: 'tiinex.portable.runtime-package.roundtrip.request.v1',
    handler: (input = {}, options = {}) => wrapPortableResult('roundtrip-runtime-package', roundTripPortableRuntimePackage(input, options))
  }),
  'plan-publication': operation({
    name: 'plan-publication',
    description: 'Build an exact shared publication plan for one qualified owned-local artifact without performing a host write.',
    safety: 'planning-only',
    inputSchema: 'tiinex.portable.publication.plan.request.v1',
    handler: (input = {}) => wrapPortableResult('plan-publication', planPortablePublication(input))
  }),
  'accept-publication-result': operation({
    name: 'accept-publication-result',
    description: 'Qualify explicit host publication execution/verification evidence and derive an exact source binding only when target-surface-specific verification succeeds.',
    safety: 'read-only-normalization',
    inputSchema: 'tiinex.portable.publication.result.request.v1',
    handler: (input = {}) => wrapPortableResult('accept-publication-result', acceptPortablePublicationResult(input))
  }),
  'serialize-session': operation({
    name: 'serialize-session',
    description: 'Serialize portable loaded material and explicit long-lived dialogue state without hidden chat provenance.',
    safety: 'local-state',
    inputSchema: 'tiinex.portable.session.open.v1',
    handler: (input = {}) => sessionOperationResult('serialize-session', serializePortableSession(openPortableSession(input)))
  }),
  'restore-session': operation({
    name: 'restore-session',
    description: 'Validate and normalize a previously serialized portable session snapshot.',
    safety: 'local-state',
    inputSchema: 'tiinex.portable.session.v1',
    handler: (input = {}) => sessionOperationResult('restore-session', restorePortableSession(input).snapshot())
  })
  });
}
