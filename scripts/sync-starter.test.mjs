import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';

import {
  CONFIG_FILE_NAME,
  LOCK_FILE_NAME,
  checkStarterDrift,
  matchesPathList,
  normalizeRelPath,
  syncFromStarter,
  writeLockFromLocal
} from './sync-starter.mjs';

/**
 * @param {string} cwd
 * @param {string[]} args
 */
function git(cwd, args) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${res.stderr}`);
  }
  return res.stdout.trim();
}

/**
 * @param {string} root
 * @param {string} relPath
 * @param {string} content
 */
function writeRel(root, relPath, content) {
  const abs = join(root, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, 'utf8');
}

describe('sync-starter CLI helpers', () => {
  it('normalizes relative paths and matches directory/file prefixes', () => {
    assert.equal(normalizeRelPath('./src\\app\\core/'), 'src/app/core');
    assert.equal(matchesPathList('src/app/core/services/seo.ts', ['src/app/core']), true);
    assert.equal(matchesPathList('src/app/core-extra/foo.ts', ['src/app/core']), false);
    assert.equal(matchesPathList('docs/starter/README.md', ['docs/starter']), true);
  });

  it('syncs additions, updates, deletions, respects exclude, and detects local drift', () => {
    const tempRoot = mkdtempSync(join(tmpdir(), 'angular-starter-sync-test-'));
    const starterDir = join(tempRoot, 'starter');
    const derivedDir = join(tempRoot, 'derived');

    try {
      // 1. Create a mock upstream starter git repository
      mkdirSync(starterDir, { recursive: true });
      git(starterDir, ['init', '-b', 'main']);
      git(starterDir, ['config', 'user.email', 'test@example.com']);
      git(starterDir, ['config', 'user.name', 'Test User']);

      writeRel(starterDir, 'src/app/core/a.ts', 'export const A = 1;\n');
      writeRel(starterDir, 'src/app/core/obsolete.ts', 'export const OLD = true;\n');
      writeRel(starterDir, 'docs/starter/README.md', '# Starter v1\n');
      writeRel(starterDir, 'package.json', '{"name": "angular-starter", "version": "1.0.0"}\n');
      git(starterDir, ['add', '.']);
      git(starterDir, ['commit', '-m', 'chore: initial starter']);

      // 2. Create a mock derived project with starter-sync.config.json
      mkdirSync(derivedDir, { recursive: true });
      writeRel(
        derivedDir,
        CONFIG_FILE_NAME,
        JSON.stringify(
          {
            remote: 'starter',
            repository: starterDir,
            ref: 'main',
            include: ['src/app/core', 'docs/starter'],
            exclude: ['src/app/core/local-override.ts'],
            hybridReview: ['package.json']
          },
          null,
          2
        )
      );
      writeRel(derivedDir, 'src/app/core/local-override.ts', 'export const OVERRIDE = true;\n');
      writeRel(derivedDir, 'docs/project/prd.md', '# My Product\n');

      // Initial dry-run should not write files
      const dry = syncFromStarter(derivedDir, { source: starterDir, dryRun: true });
      assert.deepEqual(dry.added, ['docs/starter/README.md', 'src/app/core/a.ts', 'src/app/core/obsolete.ts']);
      assert.equal(existsSync(join(derivedDir, 'src/app/core/a.ts')), false);

      // Real initial sync
      const first = syncFromStarter(derivedDir, { source: starterDir });
      assert.equal(first.added.length, 3);
      assert.equal(existsSync(join(derivedDir, LOCK_FILE_NAME)), true);
      assert.equal(existsSync(join(derivedDir, 'docs/project/prd.md')), true);
      assert.equal(existsSync(join(derivedDir, 'src/app/core/local-override.ts')), true);

      // Drift check passes cleanly right after sync
      assert.equal(checkStarterDrift(derivedDir).inSync, true);

      // Simulate accidental local edit in derived project
      writeRel(derivedDir, 'src/app/core/a.ts', 'export const A = 999; // local hack\n');
      const drift = checkStarterDrift(derivedDir);
      assert.equal(drift.inSync, false);
      assert.deepEqual(drift.modified, ['src/app/core/a.ts']);

      // Sync refuses to overwrite drifted files without --force
      assert.throws(() => syncFromStarter(derivedDir, { source: starterDir }), /Local drift detected/);

      // 3. Make an upstream change in starter: update a.ts, delete obsolete.ts, add b.ts, touch hybrid package.json
      writeRel(starterDir, 'src/app/core/a.ts', 'export const A = 2;\n');
      writeRel(starterDir, 'src/app/core/b.ts', 'export const B = 2;\n');
      rmSync(join(starterDir, 'src/app/core/obsolete.ts'));
      writeRel(starterDir, 'package.json', '{"name": "angular-starter", "version": "1.1.0"}\n');
      git(starterDir, ['add', '-A']);
      git(starterDir, ['commit', '-m', 'feat: update core and package.json']);

      // Sync with --force pulls upstream update, removes deleted file, and flags hybridReview change
      const second = syncFromStarter(derivedDir, { source: starterDir, force: true });
      assert.deepEqual(second.added, ['src/app/core/b.ts']);
      assert.deepEqual(second.updated, ['src/app/core/a.ts']);
      assert.deepEqual(second.deleted, ['src/app/core/obsolete.ts']);
      assert.deepEqual(second.hybridChanged, ['package.json']);
      assert.equal(readFileSync(join(derivedDir, 'src/app/core/a.ts'), 'utf8'), 'export const A = 2;\n');
      assert.equal(existsSync(join(derivedDir, 'src/app/core/obsolete.ts')), false);
      assert.equal(existsSync(join(derivedDir, 'src/app/core/local-override.ts')), true);
      assert.equal(checkStarterDrift(derivedDir).inSync, true);

      // writeLockFromLocal works cleanly
      const lock = writeLockFromLocal(derivedDir, { commit: second.commit, dryRun: true });
      assert.equal(lock.commit, second.commit);
      assert.equal(Object.keys(lock.files).length, 3);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
