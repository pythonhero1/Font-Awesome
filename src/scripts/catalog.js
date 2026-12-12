import { unzipSync, strFromU8 } from 'fflate';

export const styles = ['solid', 'regular', 'light', 'duotone', 'brands'];
const iconPath = /(?:^|\/)svgs\/(solid|regular|light|duotone|brands)\/([a-z0-9-]+)\.svg$/i;
const metadataPath = /(?:^|\/)metadata\/icons\.json$/i;
const nestedPath = /(?:^|\/)fontawesome-pro-[\d.]+-(?:web|desktop)\.zip$/i;
export const archiveLimit = 64 * 1024 * 1024;

function unpack(bytes, allowNested) {
  let acceptedSize = 0;
  return unzipSync(bytes, {
    filter(entry) {
      const { name, originalSize } = entry;
      const limit = iconPath.test(name) ? 128 * 1024 :
        metadataPath.test(name) || (allowNested && nestedPath.test(name)) ? archiveLimit : 0;
      if (!limit) return false;
      acceptedSize += originalSize;
      if (originalSize > limit || acceptedSize > archiveLimit) {
        throw new Error('This ZIP contains more icon data than the browser can import.');
      }
      return true;
    },
  });
}

export function readCatalog(bytes) {
  let files = unpack(bytes, true);
  const names = Object.keys(files);
  const nested = names.find(name => nestedPath.test(name) && name.endsWith('-web.zip')) ??
    names.find(name => nestedPath.test(name));
  if (!names.some(name => iconPath.test(name)) && nested) files = unpack(files[nested], false);

  const metadata = Object.keys(files).find(name => metadataPath.test(name));
  const definitions = metadata ? JSON.parse(strFromU8(files[metadata])) : {};
  const icons = new Map();
  for (const [path, svg] of Object.entries(files)) {
    const match = path.match(iconPath);
    if (!match) continue;
    const [, style, name] = match.map(part => part.toLowerCase());
    const definition = definitions[name];
    const label = typeof definition?.label === 'string' ? definition.label : name;
    const keywords = Array.isArray(definition?.search?.terms) ? definition.search.terms : [];
    icons.set(style + '/' + name, { style, name, label, svg, terms: [name, label, ...keywords].join(' ').toLowerCase() });
  }
  if (!icons.size) throw new Error('No Font Awesome SVG icons were found in this ZIP.');
  return [...icons.values()].sort((a, b) => a.name.localeCompare(b.name) || styles.indexOf(a.style) - styles.indexOf(b.style));
}
