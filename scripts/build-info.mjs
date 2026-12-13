import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function getBuildInfo(root) {
  const packageFile = path.join(root, 'package.json');
  const { version } = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
  const hash = crypto.createHash('sha256');

  function fingerprint(relativePath) {
    const file = path.join(root, relativePath);
    if (fs.statSync(file).isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) fingerprint(`${relativePath}/${child}`);
      return;
    }
    const bytes = fs.readFileSync(file);
    const data = relativePath === 'LICENSE' || /\.(?:css|html|json|md|mjs|svg|ts|tsx|ya?ml)$/i.test(relativePath)
      ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))
      : bytes;
    hash.update(`${relativePath}\0${data.length}\0`);
    hash.update(data);
  }

  for (const file of [
    'src', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
    'scripts/build.mjs', 'scripts/build-info.mjs', 'scripts/manifest.mjs', 'scripts/gen-icons.mjs', 'vite.ui.config.ts',
  ]) fingerprint(file);

  return { version, build: hash.digest('hex').slice(0, 12) };
}
