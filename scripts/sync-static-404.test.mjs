import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { syncStatic404 } from './sync-static-404.mjs';

describe('sync-static-404 script', () => {
  it('copies prerendered 404/index.html to root 404.html', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-sync-404-'));
    try {
      const notFoundDir = join(tempDir, '404');
      mkdirSync(notFoundDir, { recursive: true });
      const html =
        '<!doctype html><html><head><meta name="robots" content="noindex, nofollow"></head><body>404</body></html>';
      writeFileSync(join(notFoundDir, 'index.html'), html, 'utf8');

      const result = syncStatic404(tempDir);
      assert.equal(result.targetPath, join(tempDir, '404.html'));
      assert.equal(readFileSync(result.targetPath, 'utf8'), html);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('throws when prerendered 404/index.html is missing', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-sync-404-missing-'));
    try {
      assert.throws(() => syncStatic404(tempDir), /Missing prerendered 404 page/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
