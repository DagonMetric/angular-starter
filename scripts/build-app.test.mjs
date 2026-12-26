import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  ALLOW_SEARCH_INDEXING_DEFINE_KEY,
  SITE_URL_DEFINE_KEY,
  buildNgBuildArgs,
  extractBuildConfiguration,
  findCriticalFontPreloadHrefs,
  injectCriticalFontPreloads,
  parseBooleanEnv,
  parseUrlEnv,
  resolveEffectiveBuildSiteUrl
} from './build-app.mjs';

describe('build-app script', () => {
  it('parses valid truthy and falsy boolean environment values', () => {
    assert.equal(parseBooleanEnv(undefined), undefined);
    assert.equal(parseBooleanEnv(''), undefined);
    assert.equal(parseBooleanEnv('   '), undefined);
    assert.equal(parseBooleanEnv('true'), true);
    assert.equal(parseBooleanEnv(' TRUE '), true);
    assert.equal(parseBooleanEnv('1'), true);
    assert.equal(parseBooleanEnv('yes'), true);
    assert.equal(parseBooleanEnv('false'), false);
    assert.equal(parseBooleanEnv('0'), false);
    assert.equal(parseBooleanEnv('No'), false);
  });

  it('throws on invalid non-empty boolean environment values', () => {
    assert.throws(() => parseBooleanEnv('maybe', 'ALLOW_SEARCH_INDEXING'), /Invalid boolean value/);
  });

  it('parses valid HTTP(S) URL environment values and strips trailing slashes', () => {
    assert.equal(parseUrlEnv(undefined), undefined);
    assert.equal(parseUrlEnv(''), undefined);
    assert.equal(parseUrlEnv('   '), undefined);
    assert.equal(parseUrlEnv('https://staging.example.com/'), 'https://staging.example.com');
    assert.equal(parseUrlEnv('  http://localhost:4200///  '), 'http://localhost:4200');
  });

  it('throws on invalid or non-HTTP(S) URL environment values', () => {
    assert.throws(() => parseUrlEnv('not-a-url', 'SITE_URL'), /Invalid URL value/);
    assert.throws(() => parseUrlEnv('ftp://example.com', 'SITE_URL'), /Invalid URL protocol/);
  });

  it('appends --define flags when ALLOW_SEARCH_INDEXING and/or SITE_URL are set', () => {
    assert.deepEqual(buildNgBuildArgs(['--configuration', 'production,static'], {}), [
      'build',
      '--configuration',
      'production,static'
    ]);

    assert.deepEqual(buildNgBuildArgs(['--configuration', 'production,static'], { ALLOW_SEARCH_INDEXING: 'false' }), [
      'build',
      '--configuration',
      'production,static',
      '--define',
      `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=false`
    ]);

    assert.deepEqual(
      buildNgBuildArgs([], { ALLOW_SEARCH_INDEXING: 'true', SITE_URL: 'https://staging.example.com/' }),
      [
        'build',
        '--define',
        `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=true`,
        '--define',
        `${SITE_URL_DEFINE_KEY}="https://staging.example.com"`
      ]
    );
  });

  it('preserves explicit CLI --define overrides without duplicating them', () => {
    const cliArgs = [
      '--define',
      `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=true`,
      `--define=${SITE_URL_DEFINE_KEY}="https://override.example.com"`
    ];
    assert.deepEqual(
      buildNgBuildArgs(cliArgs, { ALLOW_SEARCH_INDEXING: 'false', SITE_URL: 'https://staging.example.com' }),
      ['build', ...cliArgs]
    );
  });

  it('extracts build configuration and resolves effective build siteUrl in precedence order', () => {
    assert.equal(extractBuildConfiguration([]), 'production');
    assert.equal(extractBuildConfiguration(['--configuration', 'development']), 'development');
    assert.equal(extractBuildConfiguration(['-c=production,static']), 'production,static');

    // Explicit CLI --define takes highest precedence
    assert.equal(
      resolveEffectiveBuildSiteUrl([`--define=${SITE_URL_DEFINE_KEY}="https://cli-override.example.com/"`], {
        SITE_URL: 'https://env-override.example.com'
      }),
      'https://cli-override.example.com'
    );

    // SITE_URL env var overrides environment file default
    assert.equal(
      resolveEffectiveBuildSiteUrl(['--configuration', 'production,static'], {
        SITE_URL: 'https://staging.example.com/'
      }),
      'https://staging.example.com'
    );

    // Falls back to configuration environment file when no override is provided
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-build-app-test-'));
    try {
      const envDir = join(tempDir, 'src', 'environments');
      mkdirSync(envDir, { recursive: true });
      writeFileSync(join(envDir, 'environment.base.ts'), "export const BASE = { siteUrl: 'http://localhost:4200' };\n");
      writeFileSync(
        join(envDir, 'environment.production.ts'),
        "export const environment = { siteUrl: resolveSiteUrl('https://fixture.example.com') };\n"
      );

      assert.equal(
        resolveEffectiveBuildSiteUrl(['--configuration', 'development'], {}, tempDir),
        'http://localhost:4200'
      );
      assert.equal(
        resolveEffectiveBuildSiteUrl(['--configuration', 'production,static'], {}, tempDir),
        'https://fixture.example.com'
      );
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('finds built critical fonts and idempotently injects preload links into built HTML files', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-font-preload-test-'));
    try {
      const mediaDir = join(tempDir, 'media');
      const aboutDir = join(tempDir, 'about');
      mkdirSync(mediaDir, { recursive: true });
      mkdirSync(aboutDir, { recursive: true });

      writeFileSync(join(mediaDir, 'material-symbols-outlined-ABCD1234.woff2'), 'font');
      writeFileSync(join(mediaDir, 'inter-latin-400-normal-EFGH5678.woff2'), 'font');
      writeFileSync(join(mediaDir, 'inter-latin-700-normal-ZZZZ9999.woff2'), 'font');

      writeFileSync(join(tempDir, 'index.html'), '<html><head><title>Home</title></head><body></body></html>');
      writeFileSync(join(aboutDir, 'index.html'), '<html><head><title>About</title></head><body></body></html>');

      assert.deepEqual(findCriticalFontPreloadHrefs(tempDir), [
        '/media/inter-latin-400-normal-EFGH5678.woff2',
        '/media/material-symbols-outlined-ABCD1234.woff2'
      ]);

      const first = injectCriticalFontPreloads(tempDir);
      assert.equal(first.updatedHtmlFiles, 2);
      const html = readFileSync(join(tempDir, 'index.html'), 'utf8');
      assert.ok(
        html.includes(
          '<link rel="preload" href="/media/material-symbols-outlined-ABCD1234.woff2" as="font" type="font/woff2" crossorigin>'
        )
      );
      assert.ok(
        html.includes(
          '<link rel="preload" href="/media/inter-latin-400-normal-EFGH5678.woff2" as="font" type="font/woff2" crossorigin>'
        )
      );

      const second = injectCriticalFontPreloads(tempDir);
      assert.equal(second.updatedHtmlFiles, 0);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
