import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../wordcraft/', import.meta.url));
const target = resolve(root, 'sw.js');
let worker = await readFile(target, 'utf8');
const match = worker.match(/const ASSETS\s*=\s*(\[[\s\S]*?\]);/);
if (!match) throw new Error('Wordcraft offline manifest was not found');
const previous = JSON.parse(match[1]);
const context = vm.createContext({window: {}});
vm.runInContext(await readFile(resolve(root, 'speech-manifest.js'), 'utf8'), context);
if (context.window.WORDCRAFT_SPEECH_META?.schemaVersion !== 2) throw new Error('Natural voice pack is required before release');
const paths = new Set(previous.filter(asset => !asset.path.startsWith('speech/') && !asset.path.startsWith('speech-natural/')).map(asset => asset.path));
['content-th-daily.js', 'content-en-daily.js', 'persistence.js', 'offline.js', 'speech-natural/ATTRIBUTION.md'].forEach(path => paths.add(path));
Object.values(context.window.WORDCRAFT_SPEECH).forEach(path => paths.add(path));
const assets = Array.from(paths).sort().map(path => ({path}));
for (const asset of assets) {
  if (asset.path.includes('..') || asset.path.startsWith('/')) throw new Error('Unexpected asset path');
  const bytes = await readFile(resolve(root, asset.path));
  asset.bytes = bytes.length;
  asset.sha256 = createHash('sha256').update(bytes).digest('hex');
}
const json = JSON.stringify(assets);
const build = 'daily1000-20261217-' + createHash('sha256').update(json).digest('hex').slice(0, 16);
worker = worker.replace(match[0], 'const ASSETS = ' + json + ';');
worker = worker.replace(/const BUILD\s*=\s*(['"])[^'"]+\1;/, 'const BUILD = ' + JSON.stringify(build) + ';');
await writeFile(target, worker);
console.log('Wordcraft offline cache:', assets.length, 'verified resources;', build);
