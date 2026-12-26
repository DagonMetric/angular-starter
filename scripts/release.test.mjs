import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { applyReleaseVersionToDir, buildReleaseTagMessage, computeNextVersion, normalizeCliNotes } from './release.mjs';

describe('release script helpers', () => {
  it('computes patch, minor, major, and explicit semver versions', () => {
    assert.equal(computeNextVersion('0.2.3', 'patch'), '0.2.4');
    assert.equal(computeNextVersion('0.2.3', 'minor'), '0.3.0');
    assert.equal(computeNextVersion('0.2.3', 'major'), '1.0.0');
    assert.equal(computeNextVersion('0.2.3', '0.4.0-rc.1'), '0.4.0-rc.1');
    assert.equal(computeNextVersion('0.2.3', 'v0.5.0'), '0.5.0');
  });

  it('rejects invalid or identical target versions', () => {
    assert.throws(() => computeNextVersion('0.2.3', '0.2.3'), /identical/);
    assert.throws(() => computeNextVersion('0.2.3', 'not-a-version'), /Invalid release target/);
  });

  it('builds annotated tag messages with optional custom highlights', () => {
    assert.equal(buildReleaseTagMessage('v0.7.0', ''), 'Release v0.7.0');
    assert.equal(buildReleaseTagMessage('v0.7.0', '   '), 'Release v0.7.0');
    assert.equal(
      buildReleaseTagMessage('v0.7.0', '  - Added automated release notes\n- Fixed CSP hash sync  '),
      'Release v0.7.0\n\n- Added automated release notes\n- Fixed CSP hash sync'
    );
    assert.equal(normalizeCliNotes('- Item 1\\n- Item 2'), '- Item 1\n- Item 2');
  });

  it('updates package.json, package-lock.json, environment.base.ts, status.md, and public/sitemap.xml', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-release-'));
    try {
      mkdirSync(join(tempDir, 'src', 'environments'), { recursive: true });
      mkdirSync(join(tempDir, 'docs', 'project', 'team-context'), { recursive: true });
      mkdirSync(join(tempDir, 'public'), { recursive: true });

      writeFileSync(join(tempDir, 'package.json'), '{\n  "name": "angular-starter",\n  "version": "0.2.3"\n}\n');
      writeFileSync(
        join(tempDir, 'package-lock.json'),
        '{\n  "name": "angular-starter",\n  "version": "0.2.3",\n  "packages": {\n    "": {\n      "name": "angular-starter",\n      "version": "0.2.3"\n    }\n  }\n}\n'
      );
      writeFileSync(
        join(tempDir, 'src', 'environments', 'environment.base.ts'),
        "export const BASE_ENVIRONMENT = {\n  appVersion: '0.2.3',\n  releaseDate: '2026-12-19T00:00:00Z',\n  production: false\n};\n"
      );
      writeFileSync(
        join(tempDir, 'docs', 'project', 'team-context', 'status.md'),
        '> **Last Updated**: 2026-12-19\n> **Current Version / Baseline**: `v0.2.3` (`angular-starter`)\n'
      );
      writeFileSync(
        join(tempDir, 'public', 'sitemap.xml'),
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset>\n  <url>\n    <loc>https://example.test/</loc>\n    <lastmod>2026-12-19</lastmod>\n  </url>\n</urlset>\n'
      );

      const dryResult = applyReleaseVersionToDir(tempDir, '0.2.4', {
        dryRun: true,
        date: '2026-12-20',
        releaseDate: '2026-12-20T09:15:00Z'
      });
      assert.equal(dryResult.updatedFiles.length, 5);
      assert.match(readFileSync(join(tempDir, 'package.json'), 'utf8'), /"0\.2\.3"/);

      const result = applyReleaseVersionToDir(tempDir, '0.2.4', {
        dryRun: false,
        date: '2026-12-20',
        releaseDate: '2026-12-20T09:15:00Z'
      });
      assert.deepEqual(result.updatedFiles, [
        'package.json',
        'package-lock.json',
        'src/environments/environment.base.ts',
        'docs/project/team-context/status.md',
        'public/sitemap.xml'
      ]);

      const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf8'));
      assert.equal(pkg.version, '0.2.4');

      const lock = JSON.parse(readFileSync(join(tempDir, 'package-lock.json'), 'utf8'));
      assert.equal(lock.version, '0.2.4');
      assert.equal(lock.packages[''].version, '0.2.4');

      const envBaseText = readFileSync(join(tempDir, 'src', 'environments', 'environment.base.ts'), 'utf8');
      assert.match(envBaseText, /appVersion: '0\.2\.4'/);
      assert.match(envBaseText, /releaseDate: '2026-12-20T09:15:00Z'/);
      const statusMd = readFileSync(join(tempDir, 'docs', 'project', 'team-context', 'status.md'), 'utf8');
      assert.match(statusMd, /`v0\.2\.4`/);
      assert.match(statusMd, /2026-12-20/);

      const sitemapXml = readFileSync(join(tempDir, 'public', 'sitemap.xml'), 'utf8');
      assert.match(sitemapXml, /<lastmod>2026-12-20<\/lastmod>/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
