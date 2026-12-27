import { createWriteStream, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createReadStream } from 'node:fs';
import archiver from 'archiver';

// fallback: use zip command if archiver missing
import { execSync } from 'node:child_process';

const out = 'dist-extension/aivance-extension-v2.0.0.zip';
try {
  execSync('mkdir -p dist-extension', { stdio: 'inherit' });
  execSync(`cd extension && zip -r ../${out} .`, { stdio: 'inherit' });
  console.log('Created', out);
} catch (e) {
  console.error('zip failed', e.message);
  process.exit(1);
}