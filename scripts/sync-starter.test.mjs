import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';

import {
  CONFIG_FILE_NAME,
  LOCK_FILE_NAME,
  checkDerivedProjectWorkarounds,
  checkStarterDrift,
  diffHybridFiles,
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

      // diffHybridFiles returns the unified upstream diff for changed hybridReview files before syncing
      const hybridDiff = diffHybridFiles(derivedDir, { source: starterDir });
      assert.deepEqual(hybridDiff.files, ['package.json']);
      assert.ok(hybridDiff.diff.includes('-{"name": "angular-starter", "version": "1.0.0"}'));
      assert.ok(hybridDiff.diff.includes('+{"name": "angular-starter", "version": "1.1.0"}'));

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

      // No hybrid diffs remain right after syncing
      assert.deepEqual(diffHybridFiles(derivedDir, { source: starterDir }).files, []);

      // writeLockFromLocal works cleanly
      const lock = writeLockFromLocal(derivedDir, { commit: second.commit, dryRun: true });
      assert.equal(lock.commit, second.commit);
      assert.equal(Object.keys(lock.files).length, 3);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('detects local starter workarounds in derived projects and respects starter-override opt-outs', () => {
    const tempRoot = mkdtempSync(join(tmpdir(), 'angular-starter-workaround-test-'));
    try {
      // Without starter-sync.lock.json (e.g. starter repo itself), check is skipped
      assert.deepEqual(checkDerivedProjectWorkarounds(tempRoot), { hasLock: false, issues: [] });

      writeRel(
        tempRoot,
        LOCK_FILE_NAME,
        JSON.stringify({
          version: 1,
          repository: 'x',
          ref: 'main',
          commit: 'abc',
          syncedAt: '2026-01-01T00:00:00Z',
          files: {}
        })
      );
      writeRel(tempRoot, 'scripts/my-app/optimize-html-head.mjs', 'export {};\n');
      writeRel(tempRoot, 'scripts/my-app/build-content.mjs', 'export {};\n');
      writeRel(
        tempRoot,
        'src/server.ts',
        "import { brotliCompress } from 'node:zlib';\nres.setHeader('Permissions-Policy', 'camera=()');\n"
      );
      writeRel(tempRoot, 'src/app/core/analytics/gtag.adapter.ts', 'export {};\n');
      writeRel(tempRoot, 'src/app/config/gtag.adapter.ts', 'export {};\n');

      const detected = checkDerivedProjectWorkarounds(tempRoot);
      assert.equal(detected.hasLock, true);
      assert.equal(detected.issues.length, 4);
      assert.ok(detected.issues.some((i) => i.includes('optimize-html-head.mjs')));
      assert.ok(detected.issues.some((i) => i.includes('Brotli/Gzip')));
      assert.ok(detected.issues.some((i) => i.includes('Permissions-Policy')));
      assert.ok(detected.issues.some((i) => i.includes('src/app/config/gtag.adapter.ts')));

      // Explicit starter-override annotations silence intentional ADR-documented forks
      writeRel(tempRoot, 'scripts/my-app/optimize-html-head.mjs', '// starter-override-file: ADR-0099\nexport {};\n');
      writeRel(
        tempRoot,
        'src/server.ts',
        "import { brotliCompress } from 'node:zlib'; // starter-override: ADR-0099\nres.setHeader('Permissions-Policy', 'camera=()'); // starter-override: ADR-0099\n"
      );
      rmSync(join(tempRoot, 'src/app/config/gtag.adapter.ts'));
      assert.deepEqual(checkDerivedProjectWorkarounds(tempRoot).issues, []);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('fetches from remote without clobbering colliding derived-project release tags', () => {
    const tempRoot = mkdtempSync(join(tmpdir(), 'angular-starter-tag-collision-test-'));
    const starterDir = join(tempRoot, 'starter');
    const derivedDir = join(tempRoot, 'derived');

    try {
      // 1. Mock upstream starter repo with v1.0.0 and v1.1.0 tags
      mkdirSync(starterDir, { recursive: true });
      git(starterDir, ['init', '-b', 'main']);
      git(starterDir, ['config', 'user.email', 'test@example.com']);
      git(starterDir, ['config', 'user.name', 'Test User']);

      writeRel(starterDir, 'src/app/core/a.ts', 'export const A = 1;\n');
      writeRel(starterDir, 'package.json', '{"name": "angular-starter", "version": "1.0.0"}\n');
      git(starterDir, ['add', '.']);
      git(starterDir, ['commit', '-m', 'chore(release): v1.0.0']);
      git(starterDir, ['tag', 'v1.0.0']);

      writeRel(starterDir, 'src/app/core/a.ts', 'export const A = 2;\n');
      writeRel(starterDir, 'package.json', '{"name": "angular-starter", "version": "1.1.0"}\n');
      git(starterDir, ['add', '.']);
      git(starterDir, ['commit', '-m', 'chore(release): v1.1.0']);
      git(starterDir, ['tag', 'v1.1.0']);
      const starterV110Commit = git(starterDir, ['rev-parse', 'v1.1.0^{commit}']);

      // 2. Mock derived git repo with its own colliding v1.0.0 and v1.1.0 tags
      mkdirSync(derivedDir, { recursive: true });
      git(derivedDir, ['init', '-b', 'main']);
      git(derivedDir, ['config', 'user.email', 'derived@example.com']);
      git(derivedDir, ['config', 'user.name', 'Derived User']);

      writeRel(
        derivedDir,
        CONFIG_FILE_NAME,
        JSON.stringify(
          {
            remote: 'starter',
            repository: starterDir,
            ref: 'main',
            include: ['src/app/core'],
            exclude: [],
            hybridReview: ['package.json']
          },
          null,
          2
        )
      );
      writeRel(derivedDir, 'README.md', '# Derived App\n');
      git(derivedDir, ['add', '.']);
      git(derivedDir, ['commit', '-m', 'chore(release): derived v1.0.0']);
      git(derivedDir, ['tag', 'v1.0.0']);
      const derivedV100Commit = git(derivedDir, ['rev-parse', 'v1.0.0^{commit}']);

      writeRel(derivedDir, 'README.md', '# Derived App v1.1.0\n');
      git(derivedDir, ['add', '.']);
      git(derivedDir, ['commit', '-m', 'chore(release): derived v1.1.0']);
      git(derivedDir, ['tag', 'v1.1.0']);
      const derivedV110Commit = git(derivedDir, ['rev-parse', 'v1.1.0^{commit}']);

      // 3. Remote sync by branch (main) must succeed without colliding with derived v1.0.0/v1.1.0 tags
      const syncedMain = syncFromStarter(derivedDir, { ref: 'v1.0.0' });
      assert.equal(readFileSync(join(derivedDir, 'src/app/core/a.ts'), 'utf8'), 'export const A = 1;\n');
      assert.equal(git(derivedDir, ['rev-parse', 'v1.0.0^{commit}']), derivedV100Commit);
      assert.equal(git(derivedDir, ['rev-parse', 'v1.1.0^{commit}']), derivedV110Commit);
      assert.notEqual(syncedMain.commit, derivedV100Commit);

      // 4. diffHybridFiles over remote must also succeed without tag clobber
      const hybridDiff = diffHybridFiles(derivedDir, { ref: 'main' });
      assert.deepEqual(hybridDiff.files, ['package.json']);
      assert.ok(hybridDiff.diff.includes('+{"name": "angular-starter", "version": "1.1.0"}'));

      // 5. Remote sync by colliding tag name (v1.1.0) must fetch upstream v1.1.0 while keeping derived v1.1.0 intact
      const syncedTag = syncFromStarter(derivedDir, { ref: 'v1.1.0' });
      assert.equal(syncedTag.commit, starterV110Commit);
      assert.equal(readFileSync(join(derivedDir, 'src/app/core/a.ts'), 'utf8'), 'export const A = 2;\n');
      assert.equal(git(derivedDir, ['rev-parse', 'v1.0.0^{commit}']), derivedV100Commit);
      assert.equal(git(derivedDir, ['rev-parse', 'v1.1.0^{commit}']), derivedV110Commit);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
