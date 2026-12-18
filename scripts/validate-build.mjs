import fs from 'fs';
import path from 'path';

const requiredFiles = [
  'dist/index.html',
  'electron/main.cjs',
  'electron/preload.cjs',
  'electron-builder.yml',
  '.github/workflows/build-windows.yml',
  '.github/workflows/release.yml',
];

let failed = false;

for (const rel of requiredFiles) {
  const full = path.resolve(process.cwd(), rel);
  if (!fs.existsSync(full)) {
    console.error(`[validate-build] Missing required file: ${rel}`);
    failed = true;
  }
}

const assetsDir = path.resolve(process.cwd(), 'dist/assets');
if (!fs.existsSync(assetsDir)) {
  console.error('[validate-build] Missing dist/assets directory');
  failed = true;
} else {
  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  if (jsFiles.length === 0) {
    console.error('[validate-build] No compiled JS bundles found in dist/assets');
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log('[validate-build] All build artifacts and Windows packaging configs verified.');
