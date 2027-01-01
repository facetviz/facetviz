// A playground config as a link, and as the code that draws it.
import { pretty } from './site.js';

/** The longest link that browsers, chats and mail pass on whole. */
export const MAX_LINK = 8000;
/** The longest config read from a link: a short one can unpack to far more. */
const MAX_CONFIG = 2_000_000;

const through = (data, stream) => new Blob([data]).stream().pipeThrough(stream);

/** `config` packed for the end of an address. */
export async function packConfig(config) {
  const packed = new Uint8Array(await new Response(through(JSON.stringify(config), new CompressionStream('deflate-raw'))).arrayBuffer());
  let binary = '';
  for (const byte of packed) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The config that `packConfig` packed. Throws when it is not one. */
export async function unpackConfig(text) {
  const packed = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const reader = through(packed, new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let json = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    json += decoder.decode(value, { stream: true });
    if (json.length > MAX_CONFIG) {
      await reader.cancel();
      throw new Error('The config in the link is too long');
    }
  }
  const config = JSON.parse(json + decoder.decode());
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('The link has no config');
  return config;
}

/** The link that opens `config` in the playground at `page`, or `undefined` when it gets too long. */
export async function shareLink(config, page) {
  const url = new URL(page);
  url.search = '';
  // After the #, which browsers do not send to the server.
  url.hash = `config=${await packConfig(config)}`;
  return url.href.length > MAX_LINK ? undefined : url.href;
}

/** Which of the three draws `config`. */
export function kindOf(config) {
  if (Array.isArray(config.rows) && Array.isArray(config.columns)) return 'FacetTable';
  return Object.hasOwn(config, 'value') ? 'FacetCard' : 'FacetViz';
}

/** The code that draws `config`. */
export function codeFor(config) {
  const kind = kindOf(config);
  return `import { ${kind} } from 'facetviz';\n\nnew ${kind}('#chart', ${pretty(config)});\n`;
}
