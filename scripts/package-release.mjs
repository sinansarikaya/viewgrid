import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBuildInfo } from './build-info.mjs';

// `pnpm run package:release` builds first. CI invokes this script directly to archive the tested builds.
const root = fileURLToPath(new URL('..', import.meta.url));
const releaseDir = path.join(root, 'release');
const { version, build } = getBuildInfo(root);
const browsers = ['chromium', 'firefox'];
const outputs = [...browsers, 'source'].map(target => `viewgrid-${version}-${target}.zip`);

function packageFiles(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return packageFiles(path.join(dir, entry.name), `${relative}/`);
    if (!entry.isFile() || /\.(?:map|ts|tsx)$|^\.env(?:\.|$)|\.(?:test|spec)\./i.test(entry.name)) {
      throw new Error(`Extension package contains a forbidden entry: ${relative}`);
    }
    return relative;
  }).sort();
}

function verifyBuild(browser, dir) {
  const manifestFile = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestFile)) throw new Error(`Missing ${browser} build. Run pnpm build:all.`);

  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const info = JSON.parse(fs.readFileSync(path.join(dir, 'build-info.json'), 'utf8'));
  if (manifest.version !== version || info.version !== version || info.build !== build) {
    throw new Error(`Stale ${browser} build (${info.version}/${info.build}). Run pnpm build:all.`);
  }

  const valid = browser === 'chromium'
    ? manifest.manifest_version === 3 && manifest.action && manifest.background?.service_worker && !manifest.background?.scripts
    : manifest.manifest_version === 2 && manifest.browser_action && !manifest.action && !manifest.host_permissions
      && manifest.background?.scripts?.length && !manifest.background?.service_worker && manifest.browser_specific_settings?.gecko?.id;
  if (!valid) throw new Error(`Invalid ${browser} manifest for release.`);
  for (const license of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'licenses/react-MIT.txt', 'licenses/react-dom-MIT.txt',
    'licenses/scheduler-MIT.txt', 'licenses/zod-MIT.txt', 'licenses/zustand-MIT.txt',
    'licenses/axe-core-MPL-2.0.txt', 'licenses/axe-core-THIRD-PARTY.txt']) {
    if (!fs.statSync(path.join(dir, license), { throwIfNoEntry: false })?.size) {
      throw new Error(`Missing ${browser} license notice: ${license}`);
    }
  }
}

function writeZip(output, base, files) {
  const py = `import json, pathlib, sys, zipfile
with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in json.load(sys.stdin):
        archive.write(pathlib.Path(sys.argv[2]) / name, name)
with zipfile.ZipFile(sys.argv[1]) as archive:
    corrupt = archive.testzip()
    if corrupt:
        raise ValueError(f'Corrupt ZIP member: {corrupt}')
`;
  const interpreters = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
  for (const interpreter of interpreters) {
    try {
      execFileSync(interpreter, ['-c', py, output, base], { input: JSON.stringify(files), stdio: ['pipe', 'inherit', 'inherit'] });
      return;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  throw new Error('Python 3 is required to package the release.');
}

const extensionFiles = browsers.map(browser => {
  const dir = path.join(root, 'dist', browser);
  verifyBuild(browser, dir);
  return packageFiles(dir);
});

// Honor repository ignore rules for local documents and generated files. The verified dist files are added below.
const sourceFiles = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(name => {
    if (!name || /(^|\/)\.[^/]+\//.test(name) || /^(dist|release|promos|rules|prompts|audits|output|test-results|playwright-report)\//.test(name)) return false;
    if (/(^|\/)(AGENTS\.md|ai-rules\.md|TASKS\.md|\.env(?!\.example$)[^/]*)$|\.(?:pyc|mp4|log|md\.audit|pem|pfx|p12|key)$|-AUDIT\.md$/i.test(name)) return false;
    return fs.lstatSync(path.join(root, name), { throwIfNoEntry: false })?.isFile();
  });
for (let index = 0; index < browsers.length; index++) {
  sourceFiles.push(...extensionFiles[index].map(file => `dist/${browsers[index]}/${file}`));
}
sourceFiles.push('dist/README.md');

fs.mkdirSync(releaseDir, { recursive: true });
const stagingDir = fs.mkdtempSync(path.join(releaseDir, '.staging-'));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
try {
  browsers.forEach((browser, index) => {
    writeZip(path.join(stagingDir, outputs[index]), path.join(root, 'dist', browser), extensionFiles[index]);
  });
  writeZip(path.join(stagingDir, outputs.at(-1)), root, [...new Set(sourceFiles)].sort());
  if (getBuildInfo(root).build !== build) throw new Error('Sources changed while packaging. Rebuild and retry.');

  const checksums = outputs.map(name => `${sha256(path.join(stagingDir, name))}  ${name}`);
  fs.writeFileSync(path.join(stagingDir, 'SHA256SUMS'), checksums.join('\n') + '\n');
  for (const name of [...outputs, 'SHA256SUMS']) {
    fs.renameSync(path.join(stagingDir, name), path.join(releaseDir, name));
  }
  console.log(`[viewgrid] Packaged ${version}/${build} (${outputs.join(', ')}) and SHA256SUMS`);
} finally {
  if (path.dirname(stagingDir) === releaseDir) fs.rmSync(stagingDir, { recursive: true, force: true });
}
