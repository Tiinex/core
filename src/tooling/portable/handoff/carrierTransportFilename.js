// A transport suffix is not package authority. Always inspect the actual bytes.
// A filename is normalized only for logical carrier naming, never for opening it.
const CARRIER = /^(.+\.handoff-package\.zip)((?:\.[A-Za-z0-9][A-Za-z0-9_-]*)*)$/i;
export function carrierTransportFilename(value = '') {
  const basename = String(value).replace(/\\/g, '/').split('/').pop() || '';
  const match = basename.match(CARRIER);
  return match ? Object.freeze({ canonicalFilename: match[1], extraExtension: match[2].slice(1), physicalFilename: basename }) : null;
}
export function canonicalCarrierFilename(value = '') {
  return carrierTransportFilename(value)?.canonicalFilename || String(value);
}
export function isZipTransportPath(value = '') {
  return /\.zip$/i.test(String(value)) || Boolean(carrierTransportFilename(value));
}
export function normalizeExtraExtension(value) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || !/^\.?[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value)) throw new Error('portable.handoff-carrier.extra-extension.invalid: supply one extension, e.g. --extra-extension docx');
  return value.replace(/^\./, '');
}
