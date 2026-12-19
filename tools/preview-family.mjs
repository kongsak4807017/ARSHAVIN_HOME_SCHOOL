import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PUBLIC_DIRS=new Set(['assets','family','subjects','worksheets','wordcraft','world','projects']);
const ROOT_FILES=new Set(['index.html','manifest.webmanifest','service-worker.js','404.html']);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.ico':'image/x-icon','.ttf':'font/ttf','.woff':'font/woff','.woff2':'font/woff2','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.pdf':'application/pdf','.md':'text/plain; charset=utf-8'};
const requestedPort=Number(process.argv.find(a=>a.startsWith('--port='))?.split('=')[1]||8080);
if(!Number.isInteger(requestedPort)||requestedPort<1024||requestedPort>65535)throw new Error('Use --port=1024 through 65535.');
const server=http.createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end();}
  let requested=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(requested.includes('\\')||requested.includes('\0')){res.writeHead(400);return res.end();}
  let relative=requested.replace(/^\/+/,'');if(!relative||relative.endsWith('/'))relative+='index.html';
  const pieces=relative.split('/');
  if(pieces.some(x=>x.startsWith('.'))||(!ROOT_FILES.has(relative)&&!PUBLIC_DIRS.has(pieces[0]))){res.writeHead(404);return res.end();}
  const filename=path.resolve(ROOT,relative),real=await fsp.realpath(filename);
  if(!real.startsWith(ROOT+path.sep)){res.writeHead(404);return res.end();}
  const ext=path.extname(filename).toLowerCase();
  if(!MIME[ext]){res.writeHead(404);return res.end();}
  const stat=await fsp.stat(real);if(!stat.isFile()){res.writeHead(404);return res.end();}
  let start=0,end=stat.size-1,status=200;
  if(req.headers.range){
   const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
   if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}
   start=m[1]?Number(m[1]):Math.max(0,stat.size-Number(m[2]));
   end=m[1]&&m[2]?Math.min(end,Number(m[2])):end;
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=stat.size){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}
   status=206;
  }
  const headers={'Content-Type':MIME[ext],'Content-Length':Math.max(0,end-start+1),'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=0, must-revalidate'};
  if(status===206)headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;
  res.writeHead(status,headers);
  if(req.method==='HEAD'||stat.size===0)return res.end();
  fs.createReadStream(real,{start,end}).on('error',()=>res.destroy()).pipe(res);
 }catch(error){if(!res.headersSent)res.writeHead(error.code==='ENOENT'?404:400);res.end();}
});
server.on('error',error=>{console.error(error.message);process.exitCode=1;});
server.listen(requestedPort,'127.0.0.1',()=>console.log('ARSHAVIN local preview: http://127.0.0.1:'+requestedPort+'/family/index.html\nCtrl+C stops the preview. Android builds bundle these files for offline use.'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
