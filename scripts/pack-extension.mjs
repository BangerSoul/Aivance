import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
const outDir = resolve('dist-extension');
const outFile = resolve(outDir, `aivance-extension-v${pkg.version}.zip`);

mkdirSync(outDir, { recursive: true });
rmSync(outFile, { force: true });
execFileSync('zip', ['-r', outFile, '.'], { cwd: resolve('extension'), stdio: 'inherit' });
console.log('Created', outFile);
