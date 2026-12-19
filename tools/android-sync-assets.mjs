#!/usr/bin/env node
// Build-time copy only: generated Android assets never become a second source tree.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export const RUNTIME_ROOTS = ['assets','curriculum','data','family','subjects','wordcraft','worksheets','world'];
export const RUNTIME_FILES = ['index.html','manifest.webmanifest','service-worker.js','sw.js'];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'android/app/build/generated/siteAssets');
const ALLOWED = new Set(['.html','.htm','.css','.js','.mjs','.json','.webmanifest','.png','.jpg','.jpeg','.webp','.svg','.gif','.ico','.mp3','.ogg','.wav','.woff','.woff2','.ttf','.otf','.pdf','.txt','.md','.glb','.gltf','.bin']);
export async function listAssets(root=ROOT) {
  const result = [];
  const walk = async relative => {
    const item = path.join(root,relative), stat = await fs.lstat(item);
    if (stat.isSymbolicLink()) throw new Error('Symlink not allowed in packaged assets: ' + relative);
    if (stat.isDirectory()) {
      const entries=await fs.readdir(item);
      for (const name of entries.sort()) {
        if (name.startsWith('.') || ['node_modules','build','qa','tests'].includes(name)) continue;
        await walk(path.join(relative,name));
      }
    } else if (ALLOWED.has(path.extname(relative).toLowerCase())) result.push(relative);
  };
  for(const relative of [...RUNTIME_FILES,...RUNTIME_ROOTS]) await walk(relative);
  return result;
}
export async function syncAssets() {
  const files = await listAssets();
  if (!files.includes(path.join('family','index.html'))) throw new Error('Missing family/index.html entry point');
  // Refuse to write anywhere outside the fixed build-output directory.
  await fs.rm(OUTPUT,{recursive:true,force:true});
  const destination=path.join(OUTPUT,'site');
  const inventory=[];
  let bytes=0;
  for (const relative of files) {
    const source=path.join(ROOT,relative), target=path.join(destination,relative);
    await fs.mkdir(path.dirname(target),{recursive:true});
    await fs.copyFile(source,target);
    const buffer=await fs.readFile(source);
    inventory.push({path:relative.split(path.sep).join('/'),bytes:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex')});
    bytes+=buffer.length;
  }
  const manifest={schemaVersion:1,entry:'site/family/index.html',files:inventory.length,bytes,assets:inventory};
  await fs.writeFile(path.join(OUTPUT,'asset-inventory.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({output:OUTPUT,files:inventory.length,bytes,entry:manifest.entry}));
  return manifest;
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) await syncAssets();
