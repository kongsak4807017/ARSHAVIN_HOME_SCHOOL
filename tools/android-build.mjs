#!/usr/bin/env node
// Reproducible local Android toolchain. Writes only .android-tools/ and build outputs.
// No global PATH/registry changes, device commands, signing secrets or silent SDK licenses.
import fs from 'node:fs/promises';
import { existsSync, createWriteStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const toolsDir = path.join(root, '.android-tools');
const sdk = path.join(toolsDir, 'sdk');
const gradleVersion = '9.1.0';
// Java-based stable CLI; v24 delegates to a new global-bin CLI unsuitable for scoped setup.
const commandToolsVersion = '19.0';
const mode = process.argv[2] || 'build';
const acceptSdkLicense = process.argv.includes('--accept-sdk-license');
const windows = process.platform === 'win32';
const host = windows ? 'windows' : process.platform === 'darwin' ? 'macosx' : 'linux';
const env = { ...process.env, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk, GRADLE_USER_HOME: path.join(toolsDir, 'gradle-home') };

async function run(executable, args, options = {}) {
  const logDirectory = path.join(toolsDir, 'logs');
  await fs.mkdir(logDirectory, { recursive: true });
  const logPath = path.join(logDirectory, mode + '-' + Date.now() + '-' + path.basename(executable).replace(/[^A-Za-z0-9.-]/g, '_') + '.log');
  console.log('Build log: ' + logPath);
  return new Promise((resolve, reject) => {
    const log = createWriteStream(logPath);
    let command = executable, parameters = args;
    if (windows && /\.(bat|cmd)$/i.test(executable)) {
      const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
      command = process.env.ComSpec || 'cmd.exe';
      parameters = ['/d', '/s', '/c', '"' + [quote(executable), ...args.map(quote)].join(' ') + '"'];
    }
    const child = spawn(command, parameters, { cwd: root, env, stdio: ['pipe', 'pipe', 'pipe'], windowsVerbatimArguments: windows && /\.(bat|cmd)$/i.test(executable), ...options });
    child.stdout.on('data', chunk => { log.write(chunk); process.stdout.write(chunk); });
    child.stderr.on('data', chunk => { log.write(chunk); process.stderr.write(chunk); });
    if (options.input) child.stdin.end(options.input); else child.stdin.end();
    child.on('error', error => { log.end('\nSPAWN ERROR: ' + error.message + '\n'); reject(error); });
    child.on('close', code => {
      log.end('\nEXIT: ' + code + '\n', () => code === 0 ? resolve() : reject(new Error(path.basename(executable) + ' exited ' + code + '; see ' + logPath)));
    });
  });
}
async function text(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Download failed: ' + response.status + ' ' + url);
  return response.text();
}
async function download(url, file, algorithm, expected) {
  if (existsSync(file)) {
    const hash = createHash(algorithm).update(await fs.readFile(file)).digest('hex');
    if (hash === expected) { console.log('Verified cached ' + path.basename(file)); return; }
    await fs.rm(file);
  }
  console.log('Downloading ' + path.basename(file));
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error('Download failed: ' + response.status);
  const temporary = file + '.part';
  await pipeline(Readable.fromWeb(response.body), createWriteStream(temporary));
  const hash = createHash(algorithm).update(await fs.readFile(temporary)).digest('hex');
  if (hash !== expected) { await fs.rm(temporary); throw new Error('Checksum mismatch: ' + path.basename(file)); }
  await fs.rename(temporary, file);
}
async function extract(zip, target) {
  await fs.mkdir(target, {recursive:true});
  // Archives are official, checksum-verified build dependencies, never project source.
  if (windows) {
    const q = value => "'" + value.replaceAll("'", "''") + "'";
    await run('powershell.exe', ['-NoProfile','-NonInteractive','-Command',
      'Expand-Archive -LiteralPath ' + q(zip) + ' -DestinationPath ' + q(target) + ' -Force']);
  } else await run('unzip', ['-q', '-o', zip, '-d', target]);
}
async function bootstrap() {
  await fs.mkdir(toolsDir, {recursive:true});
  const gradleBin = path.join(toolsDir, 'gradle-' + gradleVersion, 'bin', windows ? 'gradle.bat' : 'gradle');
  if (!existsSync(gradleBin)) {
    const url = 'https://services.gradle.org/distributions/gradle-' + gradleVersion + '-bin.zip';
    const expected = (await text(url + '.sha256')).trim();
    if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error('Invalid official Gradle checksum');
    const zip = path.join(toolsDir, 'gradle-' + gradleVersion + '-bin.zip');
    await download(url, zip, 'sha256', expected);
    await extract(zip, toolsDir);
  }
  const sdkManager = path.join(sdk, 'cmdline-tools', commandToolsVersion, 'bin', windows ? 'sdkmanager.bat' : 'sdkmanager');
  if (!existsSync(sdkManager)) {
    const repository = await text('https://dl.google.com/android/repository/repository2-1.xml');
    const packages = [...repository.matchAll(/<remotePackage path="cmdline-tools;([^"]+)"[\s\S]*?<\/remotePackage>/g)];
    const pkg = packages.find(match => match[1] === commandToolsVersion)?.[0];
    if (!pkg || !pkg.includes('channel-0')) throw new Error('Pinned stable SDK command tools unavailable');
    const archive = [...pkg.matchAll(/<archive>[\s\S]*?<\/archive>/g)].map(match=>match[0]).find(part=>part.includes('<host-os>' + host + '</host-os>'));
    const filename = archive?.match(/<url>([^<]+)<\/url>/)?.[1];
    const checksum = archive?.match(/<checksum[^>]*>([a-f0-9]+)<\/checksum>/)?.[1];
    if (!filename || !checksum || !/^[\w.-]+\.zip$/.test(filename)) throw new Error('SDK archive metadata unavailable for ' + host);
    const zip = path.join(toolsDir, filename);
    await download('https://dl.google.com/android/repository/' + filename, zip, checksum.length === 64 ? 'sha256' : 'sha1', checksum);
    const unpack = path.join(toolsDir, 'command-tools-unpack');
    await extract(zip, unpack);
    await fs.mkdir(path.join(sdk,'cmdline-tools'), {recursive:true});
    await fs.rename(path.join(unpack,'cmdline-tools'), path.join(sdk,'cmdline-tools',commandToolsVersion));
    await fs.rm(unpack,{recursive:true,force:true});
  }
  const androidJar = path.join(sdk,'platforms','android-36','android.jar');
  const aapt = path.join(sdk,'build-tools','36.0.0', windows?'aapt2.exe':'aapt2');
  if (!existsSync(androidJar) || !existsSync(aapt)) {
    if (!acceptSdkLicense) {
      console.log('SDK tools ready. Review Android SDK license and rerun with --accept-sdk-license to install platform/build tools.');
      console.log('https://developer.android.com/studio/terms');
      return {gradleBin,sdkManager,platformReady:false};
    }
    console.log('Installing Android SDK 36 and Build Tools 36.0.0 with explicit --accept-sdk-license.');
    await run(sdkManager, ['--sdk_root=' + sdk, 'platforms;android-36', 'build-tools;36.0.0'], {input:'y\n'.repeat(50)});
  }
  return {gradleBin,sdkManager,platformReady:existsSync(androidJar)&&existsSync(aapt)};
}
const validModes = ['bootstrap','build','test','lint','verify'];
if (!validModes.includes(mode)) throw new Error('Usage: node tools/android-build.mjs [' + validModes.join('|') + '] [--accept-sdk-license]');
const toolchain = await bootstrap();
if (mode === 'bootstrap') {
  console.log(JSON.stringify({sdk,gradleVersion,commandToolsVersion,platformReady:toolchain.platformReady},null,2));
} else {
  if (!toolchain.platformReady) throw new Error('SDK platform missing. Bootstrap with explicit SDK license acceptance first.');
  const targets = mode === 'build' ? ['assembleDebug'] : mode === 'test' ? ['testDebugUnitTest'] : mode === 'lint' ? ['lintDebug'] : ['testDebugUnitTest','lintDebug','assembleDebug'];
  await run(toolchain.gradleBin,['-p',path.join(root,'android'),'--no-daemon','--console=plain',...targets]);
  console.log('Android ' + mode + ' complete. APK: android/app/build/outputs/apk/debug/app-debug.apk');
}
