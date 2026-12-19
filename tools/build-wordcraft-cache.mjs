/**
 * Build the exact public Wordcraft whitelist from shipped runtime references.
 * No directory scan: profile data, exports and native build output are excluded.
 * Usage: node tools/build-wordcraft-cache.mjs [--check]
 */
import {readFile,writeFile,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,isAbsolute,sep,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';

const root=fileURLToPath(new URL('../',import.meta.url));
const game=resolve(root,'wordcraft'),target=resolve(game,'sw.js');
const template=await readFile(resolve(root,'tools/wordcraft-worker-template.js'),'utf8');
const html=await readFile(resolve(game,'index.html'),'utf8');
const shared=[
 '../family/store.js','../family/native.js','../family/learner-storage.js',
 '../family/journal.js','../family/gate-core.js','../family/gate.js','../family/gate.css'
];
const sharedSet=new Set(shared),paths=new Set(['index.html','speech-natural/ATTRIBUTION.md',...shared]);
function add(raw,parent='index.html'){
 const value=String(raw).trim().split(/[?#]/,1)[0];
 if(!value||/^data:/i.test(value))return;
 if(/^[a-z][a-z\d+.-]*:/i.test(value)||value.startsWith('/')||/[\\\0]/.test(value))throw Error('Non-local runtime asset: '+raw);
 const path=posix.normalize(posix.join(posix.dirname(parent),value));
 if((path==='..'||path.startsWith('../'))&&!sharedSet.has(path))throw Error('Outside the reviewed shared allowlist: '+path);
 if(path==='.'||path.endsWith('/'))throw Error('Expected a public file: '+path);
 paths.add(path);
}
for(const tag of html.matchAll(/<(?:script|link)\b[^>]*>/gi)){
 const ref=tag[0].match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i);
 if(ref)add(ref[1]);
}
// CSS URLs resolve relative to their stylesheet, not to index.html.
const scanned=new Set();
while(true){
 const next=[...paths].find(path=>path.endsWith('.css')&&!scanned.has(path));
 if(!next)break;
 scanned.add(next);
 const css=await readFile(resolve(game,next),'utf8');
 for(const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g))add(match[1],next);
 for(const match of css.matchAll(/@import\s+["']([^"']+)["']/g))add(match[1],next);
}
for(const path of [...paths].filter(path=>path.endsWith('.webmanifest'))){
 const manifest=JSON.parse(await readFile(resolve(game,path),'utf8'));
 for(const icon of manifest.icons||[])if(icon.src)add(icon.src,path);
}
const context=vm.createContext({window:{}});
vm.runInContext(await readFile(resolve(game,'speech-manifest.js'),'utf8'),context,{timeout:2000,filename:'speech-manifest.js'});
if(context.window.WORDCRAFT_SPEECH_META?.schemaVersion!==2)throw Error('Natural voice pack schema 2 is required');
const speech=context.window.WORDCRAFT_SPEECH;
if(!speech||typeof speech!=='object'||!Object.keys(speech).length)throw Error('Speech manifest is empty');
for(const path of Object.values(speech)){
 if(typeof path!=='string'||!/^speech-natural\/(?:th|en)\/[a-f0-9]{24}\.mp3$/.test(path))throw Error('Unexpected speech path: '+path);
 add(path);
}
const gameReal=await realpath(game);
const sharedResolved=new Map(await Promise.all(shared.map(async path=>[path,await realpath(resolve(game,path))])));
const assets=[...paths].sort().map(path=>({path}));
let position=0;
async function hashWorker(){
 while(position<assets.length){
  const asset=assets[position++],path=await realpath(resolve(game,asset.path));
  const within=relative(gameReal,path);
  if((within==='..'||within.startsWith('..'+sep)||isAbsolute(within))&&sharedResolved.get(asset.path)!==path)throw Error('Missing or out-of-scope runtime asset: '+asset.path);
  const bytes=await readFile(path);
  if(/\.(?:js|mjs|css|html|json|webmanifest|md|svg)$/.test(asset.path)&&bytes.includes(Buffer.from('\r\n')))throw Error('Runtime text must use LF for portable integrity hashes: '+asset.path);
  asset.bytes=bytes.length;asset.sha256=createHash('sha256').update(bytes).digest('hex');
 }
}
await Promise.all(Array.from({length:8},hashWorker));
// GitHub serves committed bytes. Detect any Git newline/filter conversion,
// including public assets whose extension is not in the text guard above.
const gitPaths=assets.map(asset=>posix.normalize('wordcraft/'+asset.path));
const gitInput=gitPaths.join('\n')+'\n';
const gitHashes=flags=>execFileSync('git',['hash-object',...flags,'--stdin-paths'],{cwd:root,input:gitInput,maxBuffer:2*1024*1024}).toString().trim().split('\n');
const cleanHashes=gitHashes([]),rawHashes=gitHashes(['--no-filters']);
const filtered=gitPaths.filter((_,index)=>cleanHashes[index]!==rawHashes[index]);
if(filtered.length)throw Error('Git would change offline asset bytes; normalize before release: '+filtered.join(', '));
const encoded=JSON.stringify(assets);
const build='family-'+createHash('sha256').update(encoded).update(template).digest('hex').slice(0,16);
if(!template.includes('__BUILD__')||!template.includes('__ASSETS__'))throw Error('Worker template markers missing');
const worker=template.replace('__BUILD__',JSON.stringify(build)).replace('__ASSETS__',encoded);
new vm.Script(worker,{filename:'wordcraft/sw.js'});
if(process.argv.includes('--check')){
 const current=await readFile(target,'utf8');
 if(current!==worker)throw Error('Wordcraft cache is stale: run node tools/build-wordcraft-cache.mjs');
}else await writeFile(target,worker);
console.log(JSON.stringify({build,assets:assets.length,speech:new Set(Object.values(speech)).size,
 shared:shared.length,bytes:assets.reduce((sum,asset)=>sum+asset.bytes,0),check:process.argv.includes('--check')}));
