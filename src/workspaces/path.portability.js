// A portable output-name policy, not an assertion about every filesystem.
// This module is host-neutral so browser projections and Node writers use
// exactly the same component budget. No input/read/semantic Parent changes.
const encoder = new TextEncoder();
const COMPONENT_LIMIT = 255;
const WINDOWS_LEGACY_PATH_LIMIT = 259; // visible UTF-16 units, excluding NUL
const POSIX_PATH_LIMIT = 4095; // common Linux syscall boundary, excluding NUL
const COMPONENT_ADVICE = 240; // early advice only, not a second hard limit
const isWindowsAbsolute = s => /^(?:[A-Za-z]:[\\/]|[\\/]{2})/.test(s);

export function inspectPortableOutputPath(relativePath, { absolutePath = '', kind = 'file' } = {}) {
  const relative = String(relativePath || '');
  const absolute = String(absolutePath || '');
  const components = (absolute || relative).split(/[\\/]/).filter(Boolean);
  const measures = components.map(component => ({ component, utf8Bytes: encoder.encode(component).byteLength, utf16Units: component.length }));
  const longest = measures.reduce((a,b) => Math.max(b.utf8Bytes,b.utf16Units) > Math.max(a.utf8Bytes,a.utf16Units) ? b : a, {component:'',utf8Bytes:0,utf16Units:0});
  const invalid = measures.find(m => m.utf8Bytes > COMPONENT_LIMIT || m.utf16Units > COMPONENT_LIMIT);
  const absoluteWindows = isWindowsAbsolute(absolute);
  const pathLength = absolute ? (absoluteWindows ? absolute.length : encoder.encode(absolute).byteLength) : null;
  const pathLimit = !absolute ? null : absoluteWindows ? WINDOWS_LEGACY_PATH_LIMIT : absolute.startsWith('/') ? POSIX_PATH_LIMIT : null;
  const reasonCode = invalid ? 'component-too-long' : pathLimit !== null && pathLength > pathLimit ? 'destination-path-too-long' : '';
  const relativeIsAbsolute = isWindowsAbsolute(relative) || relative.startsWith('/');
  const remainingLegacyWindowsRootUnits = relativeIsAbsolute ? null : Math.max(0, WINDOWS_LEGACY_PATH_LIMIT - relative.length - 1);
  // 80 units is advisory headroom for a receiver checkout root, never a hard
  // relative-path cap. An actual destination is the only full-path proof.
  const near = longest.utf8Bytes >= COMPONENT_ADVICE || longest.utf16Units >= COMPONENT_ADVICE || (pathLimit !== null && pathLength >= pathLimit - 15) || (remainingLegacyWindowsRootUnits !== null && remainingLegacyWindowsRootUnits < 80);
  const nextAction = kind === 'carrier' ? 'If lineage is consuming the filename budget, qualify a new carrier Major using --package-major and --major-reason with the exact existing parent and complete required closure; do not change acceptance or discard Workspaces. Otherwise shorten the actual prefix/route label or choose a shorter destination root as appropriate.' : kind === 'lineage' ? 'If the numeric lineage consumes the budget, allocate a new directory-local Major dimension and retain the actual semantic Parent; use the same new dimension for related files. Otherwise choose a concise slug or shorter destination directory. Requalify all proposed output paths before writing.' : 'Use a shorter filename or destination root. For a lineage-owned file, qualify a new Major dimension for the related files if needed; retain the semantic Parent and exact history.';
  return Object.freeze({ state:reasonCode?'blocked':near?'near-limit':'ready', reasonCode, relativePath:relative, ...(absolute?{absolutePath:absolute}:{}), componentLimitUtf8Bytes:COMPONENT_LIMIT, componentLimitUtf16Units:COMPONENT_LIMIT, longestComponent:longest, ...(invalid?{offendingComponent:invalid}:{}), ...(pathLimit!==null?{destinationPathLength:pathLength,destinationPathLimit:pathLimit,destinationPathUnit:absoluteWindows?'utf16-units':'utf8-bytes'}:{}), remainingLegacyWindowsRootUnits, nextAction,
    boundary:'Portable output policy: 255 UTF-8 bytes and UTF-16 units per component; known Windows destination uses conservative legacy compatibility, known POSIX absolute path uses common Linux syscall budget. Unknown receiver root/volume is not guaranteed. Read and repair of historical material are not blocked by this policy.' });
}

export function assertPortableOutputPath(relativePath, options = {}) {
  const receipt = inspectPortableOutputPath(relativePath, options);
  if (receipt.state === 'blocked') {
    const detail = receipt.offendingComponent ? `${receipt.offendingComponent.utf8Bytes} UTF-8 bytes / ${receipt.offendingComponent.utf16Units} UTF-16 units; limit 255 per component` : `${receipt.destinationPathLength} ${receipt.destinationPathUnit}; limit ${receipt.destinationPathLimit}`;
    const error = new Error(`portable.output-path.${receipt.reasonCode}: ${receipt.relativePath} (${detail}). ${receipt.nextAction} No write performed.`);
    error.code = `portable.output-path.${receipt.reasonCode}`;
    error.pathPortability = receipt;
    throw error;
  }
  return receipt;
}
