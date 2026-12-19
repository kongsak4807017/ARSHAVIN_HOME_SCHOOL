import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const FIXTURES={
  family:'family/index.html',
  lesson:'subjects/human-body/sleep-ready-brain.html',
  module:'world/reading-rules.mjs',
  audio:'wordcraft/speech/en-001.mp3',
  pdf:'worksheets/print/ai-decisions-confidence-human-escalation.pdf'
};

async function freePort(){
  const reservation=net.createServer();
  await new Promise((resolve,reject)=>{reservation.once('error',reject);reservation.listen(0,'127.0.0.1',resolve);});
  const port=reservation.address().port;
  await new Promise((resolve,reject)=>reservation.close(error=>error?reject(error):resolve()));
  assert.ok(port>=1024&&port<=65535);
  return port;
}

function request(port,target,{method='GET',headers={}}={}){
  return new Promise((resolve,reject)=>{
    const req=http.request({host:'127.0.0.1',port,path:target,method,headers,agent:false},res=>{
      const chunks=[];
      res.on('data',chunk=>chunks.push(chunk));
      res.on('error',reject);
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
    });
    req.setTimeout(5000,()=>req.destroy(new Error('HTTP preview request timed out: '+target)));
    req.on('error',reject);req.end();
  });
}

async function startServer(port){
  const child=spawn(process.execPath,[path.join(ROOT,'tools/preview-family.mjs'),'--port='+port],{
    cwd:ROOT,stdio:['ignore','pipe','pipe'],windowsHide:true
  });
  let output='',errors='';
  child.stdout.on('data',chunk=>{output+=chunk.toString();});
  child.stderr.on('data',chunk=>{errors+=chunk.toString();});
  // Register cleanup before awaiting readiness, so even a launch failure cannot leak a process.
  async function stop(){
    if(child.exitCode!==null||child.signalCode!==null)return;
    await new Promise((resolve,reject)=>{
      const forced=setTimeout(()=>child.kill('SIGKILL'),2500);forced.unref();
      const timeout=setTimeout(()=>reject(new Error('Preview process did not exit: '+output+errors)),5000);timeout.unref();
      child.once('exit',()=>{clearTimeout(forced);clearTimeout(timeout);resolve();});
      child.kill('SIGTERM');
    });
  }
  try{
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(new Error('Preview did not become ready: '+output+errors)),10000);
      function finish(error){clearTimeout(timer);child.stdout.off('data',onData);child.off('error',onError);child.off('exit',onExit);error?reject(error):resolve();}
      function onData(){if(output.includes('ARSHAVIN local preview:'))finish();}
      function onError(error){finish(error);}
      function onExit(code,signal){finish(new Error('Preview exited before readiness: '+code+'/'+signal+' '+errors));}
      child.stdout.on('data',onData);child.once('error',onError);child.once('exit',onExit);
    });
    return {child,stop,output:()=>output,errors:()=>errors};
  }catch(error){await stop();throw error;}
}

test('local family preview: actual public assets, byte ranges and private-path denial',{timeout:30000},async t=>{
  const port=await freePort(),server=await startServer(port);
  t.after(async()=>{
    await server.stop();
    assert.ok(server.child.exitCode!==null||server.child.signalCode!==null,'preview child process exited');
    await assert.rejects(()=>request(port,'/family/index.html'),error=>error.code==='ECONNREFUSED','preview no longer listens after teardown');
  });
  assert.match(server.output(),new RegExp('http://127\\.0\\.0\\.1:'+port+'/family/index\\.html'));

  await t.test('launcher resolves its own folder and invokes the tested server',async()=>{
    const launcher=await readFile(path.join(ROOT,'START_ARSHAVIN.cmd'),'utf8');
    const pkg=JSON.parse(await readFile(path.join(ROOT,'package.json'),'utf8'));
    assert.match(launcher,/cd \/d "%~dp0"/i);
    assert.match(launcher,/where node/i);
    assert.match(launcher,/call npm run dev/i);
    assert.equal(pkg.scripts.dev,'node tools/preview-family.mjs');
  });

  await t.test('root, family, lesson and ES module return their real file bytes and MIME types',async()=>{
    for(const [url,file,mime]of [
      ['/','index.html','text/html; charset=utf-8'],
      ['/family/',FIXTURES.family,'text/html; charset=utf-8'],
      ['/'+FIXTURES.family,FIXTURES.family,'text/html; charset=utf-8'],
      ['/'+FIXTURES.lesson+'?preview=1',FIXTURES.lesson,'text/html; charset=utf-8'],
      ['/'+FIXTURES.module,FIXTURES.module,'text/javascript; charset=utf-8']
    ]){
      const response=await request(port,url),bytes=await readFile(path.join(ROOT,file));
      assert.equal(response.status,200,url);
      assert.equal(response.headers['content-type'],mime,url);
      assert.equal(Number(response.headers['content-length']),bytes.length,url);
      assert.equal(response.headers['x-content-type-options'],'nosniff',url);
      assert.equal(response.headers['accept-ranges'],'bytes',url);
      assert.deepEqual(response.body,bytes,url+': exact source file bytes');
    }
  });

  await t.test('PDF is a real downloadable PDF; HEAD returns matching metadata and no body',async()=>{
    const bytes=await readFile(path.join(ROOT,FIXTURES.pdf));
    assert.equal(bytes.subarray(0,5).toString('ascii'),'%PDF-');
    const response=await request(port,'/'+FIXTURES.pdf);
    assert.equal(response.status,200);
    assert.equal(response.headers['content-type'],'application/pdf');
    assert.deepEqual(response.body,bytes);
    const head=await request(port,'/'+FIXTURES.pdf,{method:'HEAD'});
    assert.equal(head.status,200);assert.equal(head.body.length,0);
    assert.equal(head.headers['content-type'],'application/pdf');
    assert.equal(Number(head.headers['content-length']),bytes.length);
  });

  await t.test('MP3 full, bounded, open-ended, suffix and HEAD ranges return exact bytes',async()=>{
    const bytes=await readFile(path.join(ROOT,FIXTURES.audio)),url='/'+FIXTURES.audio;
    assert.ok(bytes.length>128,'actual bundled speech recording');
    const full=await request(port,url);
    assert.equal(full.status,200);assert.equal(full.headers['content-type'],'audio/mpeg');
    assert.deepEqual(full.body,bytes);
    for(const [range,start,end]of [
      ['bytes=0-63',0,63],
      ['bytes=64-',64,bytes.length-1],
      ['bytes=-32',bytes.length-32,bytes.length-1],
      ['bytes=0-'+(bytes.length+500),0,bytes.length-1]
    ]){
      const part=await request(port,url,{headers:{Range:range}});
      assert.equal(part.status,206,range);
      assert.equal(part.headers['content-type'],'audio/mpeg',range);
      assert.equal(part.headers['content-range'],'bytes '+start+'-'+end+'/'+bytes.length,range);
      assert.equal(Number(part.headers['content-length']),end-start+1,range);
      assert.deepEqual(part.body,bytes.subarray(start,end+1),range);
    }
    const head=await request(port,url,{method:'HEAD',headers:{Range:'bytes=0-15'}});
    assert.equal(head.status,206);assert.equal(head.body.length,0);
    assert.equal(head.headers['content-range'],'bytes 0-15/'+bytes.length);
    assert.equal(Number(head.headers['content-length']),16);
  });

  await t.test('malformed, unsatisfiable and multipart ranges are rejected with size evidence',async()=>{
    const bytes=await readFile(path.join(ROOT,FIXTURES.audio));
    for(const range of ['bytes=','bytes=-','bytes=a-b','items=0-3','bytes=9-2','bytes=-0','bytes=0-1,4-5','bytes='+bytes.length+'-','bytes=9007199254740992-']){
      const response=await request(port,'/'+FIXTURES.audio,{headers:{Range:range}});
      assert.equal(response.status,416,range);
      assert.equal(response.headers['content-range'],'bytes */'+bytes.length,range);
      assert.equal(response.body.length,0,range);
    }
  });

  await t.test('private repository/build files and traversal paths never return content',async()=>{
    // Raw HTTP paths preserve encodings for the producer to validate; no client-side URL normalisation.
    for(const target of [
      '/.git/config','/android/local.properties','/package.json','/package-lock.json',
      '/tools/preview-family.mjs','/tests/family-preview.test.mjs',
      '/.env','/family/.env','/assets/../.git/config',
      '/assets/%2e%2e%2f.git/config','/assets/%2e%2e%2fandroid/local.properties',
      '/family/%2e%2e%2fpackage.json','/assets/%5c..%5c.git%5cconfig',
      '/assets/%00private.js','/family/%ZZ'
    ]){
      const response=await request(port,target);
      assert.ok(response.status===400||response.status===404,target+': denied with 400/404, got '+response.status);
      assert.equal(response.body.length,0,target+': no private content');
    }
  });

  await t.test('write methods are refused; unknown public assets stay missing',async()=>{
    for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS']){
      const response=await request(port,'/family/index.html',{method});
      assert.equal(response.status,405,method);
      assert.equal(response.headers.allow,'GET, HEAD',method);
      assert.equal(response.body.length,0,method);
    }
    const missing=await request(port,'/family/this-test-route-does-not-exist.html');
    assert.equal(missing.status,404);assert.equal(missing.body.length,0);
  });

  assert.equal(server.errors(),'','server emitted no errors');
});
