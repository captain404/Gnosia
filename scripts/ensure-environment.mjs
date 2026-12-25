// Creates the local Angular environment file from the committed example on a
// fresh clone. Existing environment.ts files are never overwritten.
import { copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'src/environments/environment.ts');
const example = resolve(root, 'src/environments/environment.example.ts');

if (!existsSync(target)) {
  copyFileSync(example, target);
  console.log('Created src/environments/environment.ts from environment.example.ts');
}
