import { resolveSchemaModule } from './resolver.js';
import { schemaMarkdown } from './registry.js';
import { qualifiedCreationAuthorityFromSchemaSource, qualifyBundledSchemaReadableText } from './schema.source.js';
import { parsePortableSchemaDocument } from '../tooling/portable/schema/schema.contract.js';

/** Resolve declarations against the already qualified registry, not against a
 * schema ID, filename or fallback alone. This is contract authority, not a
 * renderer, invocation, publication or permission check. The pure portable
 * contract validator still requires explicit resolver input. */
export function registeredContractResolvers() {
  const cache = new Map();
  return Object.freeze({ resolveSchemaAuthority(schemaId) {
    const id = String(schemaId || '').trim();
    if (!id) return null;
    if (!cache.has(id)) cache.set(id, registeredSchemaAuthority(id));
    return cache.get(id);
  } });
}

function registeredSchemaAuthority(id) {
  const resolution = resolveSchemaModule({ schemaId: id });
  const module = resolution.module;
  if (resolution.fallbackUsed || module?.id !== id) return null;
  const source = module.schemaSource?.qualify?.();
  if (source?.state !== 'qualified' || source.schemaId !== id
      || source.validationLineageAuthority?.state !== 'qualified'
      || source.compiledContract?.validationContract?.lineageQualification?.state !== 'valid') return null;
  const creation = qualifiedCreationAuthorityFromSchemaSource(module);
  const readable = qualifyBundledSchemaReadableText(module.schemaSource, schemaMarkdown(id));
  const document = readable.state === 'qualified' ? parsePortableSchemaDocument(readable.markdown) : null;
  // Naming has its own schema-local authority; creation authority does not imply it.
  const naming = document?.validation?.groups?.find(group => group.name === 'File Naming');
  return Object.freeze({
    targetKind: 'artifact',
    generation: creation.state === 'qualified',
    fileNaming: Boolean(document?.schemaId === id && naming?.categories?.some(category => category.name === 'Allowed Shapes' && category.items?.length))
  });
}
