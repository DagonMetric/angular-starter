#!/usr/bin/env node
/**
 * Copies the prerendered `/404/index.html` page to root `/404.html` in `dist/app/browser`
 * so Classic Firebase Hosting serves genuine HTTP 404 responses for unknown routes (no soft-404).
 */

import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');
const DEFAULT_DIST_DIR = join(ROOT, 'dist', 'app', 'browser');

/**
 * Copies `<distDir>/404/index.html` to `<distDir>/404.html` when present.
 * @param {string} [distDir]
 */
export function syncStatic404(distDir = DEFAULT_DIST_DIR) {
  const sourcePath = join(distDir, '404', 'index.html');
  const targetPath = join(distDir, '404.html');

  if (!existsSync(sourcePath)) {
    throw new Error(`[sync-static-404] Missing prerendered 404 page: ${sourcePath}`);
  }

  copyFileSync(sourcePath, targetPath);
  return { sourcePath, targetPath };
}

function runCli() {
  const distIndex = process.argv.indexOf('--dist');
  const distDir =
    distIndex !== -1 && process.argv[distIndex + 1] ? resolve(ROOT, process.argv[distIndex + 1]) : DEFAULT_DIST_DIR;
  const result = syncStatic404(distDir);
  process.stdout.write(`[sync-static-404] Generated ${result.targetPath} from prerendered /404/index.html.\n`);
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  try {
    runCli();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
