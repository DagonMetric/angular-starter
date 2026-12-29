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
  extractTopToolbarLogoPreloads,
  findBuiltCriticalFonts,
  findBuiltLocaleChunks,
  findCriticalFontPreloadHrefs,
  injectCriticalFontPreloads,
  isStaticOnlyBuild,
  optimizeBuiltHtmlHeads,
  optimizeHtmlDocumentHead,
  parseBooleanEnv,
  parseUrlEnv,
  precompressStaticAssets,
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

  it('finds built critical fonts and idempotently optimizes locale-aware preloads & SEO head order', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-font-preload-test-'));
    try {
      const browserDir = join(tempDir, 'browser');
      const serverDir = join(tempDir, 'server');
      const mediaDir = join(browserDir, 'media');
      const aboutDir = join(browserDir, 'about');
      const myDir = join(browserDir, 'my');
      mkdirSync(mediaDir, { recursive: true });
      mkdirSync(aboutDir, { recursive: true });
      mkdirSync(myDir, { recursive: true });
      mkdirSync(serverDir, { recursive: true });

      writeFileSync(join(mediaDir, 'material-symbols-outlined-ABCD1234.woff2'), 'font');
      writeFileSync(join(mediaDir, 'inter-latin-400-normal-EFGH5678.woff2'), 'font');
      writeFileSync(join(mediaDir, 'inter-latin-600-normal-EFGH6000.woff2'), 'font');
      writeFileSync(join(mediaDir, 'noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2'), 'font');
      writeFileSync(join(mediaDir, 'noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2'), 'font');
      writeFileSync(join(mediaDir, 'inter-latin-700-normal-ZZZZ9999.woff2'), 'font');
      writeFileSync(join(browserDir, 'chunk-MYI18N01.js'), 'export const MY_TRANSLATIONS = {};');
      writeFileSync(join(browserDir, 'main-MAIN0001.js'), 'import("./chunk-MYI18N01.js").then(m=>m.MY_TRANSLATIONS)');

      const inlineScript = '<script nonce="__CSP_NONCE__">window.__antiFouc=1;</script>';
      writeFileSync(
        join(browserDir, 'index.html'),
        `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">${inlineScript}<style>body{}</style><meta property="og:title" content="Home"><script id="app-seo-json-ld" type="application/ld+json">{"@type":"WebPage"}</script></head><body></body></html>`
      );
      writeFileSync(
        join(aboutDir, 'index.html'),
        '<html lang="en"><head><title>About</title></head><body></body></html>'
      );
      writeFileSync(
        join(myDir, 'index.html'),
        '<html lang="my"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{}</style><meta name="description" content="MY"></head><body></body></html>'
      );
      writeFileSync(
        join(serverDir, 'index.server.html'),
        '<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>'
      );

      assert.deepEqual(findBuiltCriticalFonts(browserDir), {
        icons: '/media/material-symbols-outlined-ABCD1234.woff2',
        latin: '/media/inter-latin-400-normal-EFGH5678.woff2',
        latinHeading: '/media/inter-latin-600-normal-EFGH6000.woff2',
        myanmar: '/media/noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2',
        myanmarHeading: '/media/noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2'
      });

      assert.deepEqual(findBuiltLocaleChunks(browserDir), {
        myanmarI18n: '/chunk-MYI18N01.js'
      });

      assert.deepEqual(findCriticalFontPreloadHrefs(browserDir), [
        '/media/inter-latin-400-normal-EFGH5678.woff2',
        '/media/inter-latin-600-normal-EFGH6000.woff2',
        '/media/material-symbols-outlined-ABCD1234.woff2',
        '/media/noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2',
        '/media/noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2'
      ]);

      const first = optimizeBuiltHtmlHeads(browserDir, serverDir);
      assert.equal(first.updatedHtmlFiles, 4);

      const enHtml = readFileSync(join(browserDir, 'index.html'), 'utf8');
      assert.ok(enHtml.includes(inlineScript));
      assert.ok(
        enHtml.includes(
          '<link rel="preload" href="/media/material-symbols-outlined-ABCD1234.woff2" as="font" type="font/woff2" crossorigin>'
        )
      );
      assert.ok(
        enHtml.includes(
          '<link rel="preload" href="/media/inter-latin-400-normal-EFGH5678.woff2" as="font" type="font/woff2" crossorigin>'
        )
      );
      assert.ok(
        enHtml.includes(
          '<link rel="preload" href="/media/inter-latin-600-normal-EFGH6000.woff2" as="font" type="font/woff2" crossorigin>'
        )
      );
      assert.ok(!enHtml.includes('noto-sans-myanmar-myanmar-400-normal'));
      assert.ok(!enHtml.includes('/chunk-MYI18N01.js'));
      assert.ok(enHtml.indexOf('rel="preload"') < enHtml.indexOf('<style>'));
      assert.ok(enHtml.indexOf('property="og:title"') < enHtml.indexOf('<style>'));
      assert.ok(enHtml.indexOf('id="app-seo-json-ld"') < enHtml.indexOf('<style>'));

      const myHtml = readFileSync(join(myDir, 'index.html'), 'utf8');
      assert.ok(myHtml.includes('/media/noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2'));
      assert.ok(myHtml.includes('/media/noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2'));
      assert.ok(myHtml.includes('<link rel="modulepreload" href="/chunk-MYI18N01.js">'));
      assert.ok(!myHtml.includes('/media/inter-latin-400-normal-EFGH5678.woff2'));
      assert.ok(myHtml.indexOf('name="description"') < myHtml.indexOf('<style>'));

      const serverHtml = readFileSync(join(serverDir, 'index.server.html'), 'utf8');
      assert.ok(serverHtml.includes('/media/inter-latin-400-normal-EFGH5678.woff2'));

      // Direct helper + backwards-compatible alias idempotency check
      assert.equal(
        optimizeHtmlDocumentHead('<html><body>no head</body></html>', { fonts: first.fonts }),
        '<html><body>no head</body></html>'
      );
      const second = injectCriticalFontPreloads(browserDir);
      assert.equal(second.updatedHtmlFiles, 0);

      // Static-only mode strips unused __CSP_NONCE__ placeholders while still hoisting SEO tags even with no fonts
      const staticHtml =
        '<html lang="en"><head><script nonce="__CSP_NONCE__">window.__x=1;</script><style>body{}</style><link rel="prev" href="/p1"><meta name="description" content="Static"></head><body><app-root ngCspNonce="__CSP_NONCE__"></app-root></body></html>';
      const stripped = optimizeHtmlDocumentHead(staticHtml, {
        fonts: { icons: null, latin: null, myanmar: null },
        stripUnusedCspNoncePlaceholders: true
      });
      assert.ok(!stripped.includes('__CSP_NONCE__'));
      assert.ok(stripped.includes('<script>window.__x=1;</script>'));
      assert.ok(stripped.indexOf('rel="prev"') < stripped.indexOf('<style>'));
      assert.ok(stripped.indexOf('name="description"') < stripped.indexOf('<style>'));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('pre-compresses compressible static assets >= threshold into .br and .gz sidecars while skipping small/binary files', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-precompress-test-'));
    try {
      const largeJs = `export const msg = "${'angular-starter '.repeat(200)}";\n`;
      writeFileSync(join(tempDir, 'main-ABCD1234.js'), largeJs, 'utf8');
      writeFileSync(join(tempDir, 'tiny.js'), 'export const x = 1;\n', 'utf8');
      writeFileSync(join(tempDir, 'font.woff2'), Buffer.alloc(4096, 1));

      const result = precompressStaticAssets(tempDir);
      assert.equal(result.brotliCount, 1);
      assert.equal(result.gzipCount, 1);

      const brBuf = readFileSync(join(tempDir, 'main-ABCD1234.js.br'));
      const gzBuf = readFileSync(join(tempDir, 'main-ABCD1234.js.gz'));
      assert.ok(brBuf.byteLength < Buffer.byteLength(largeJs));
      assert.ok(gzBuf.byteLength < Buffer.byteLength(largeJs));
      assert.ok(brBuf.byteLength <= gzBuf.byteLength);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('classifies static/spa configurations as static-only even when a stale dist/app/server directory exists', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-static-flag-test-'));
    try {
      const staleServerDir = join(tempDir, 'server');
      mkdirSync(staleServerDir, { recursive: true });
      assert.equal(isStaticOnlyBuild(['--configuration', 'production,static'], staleServerDir), true);
      assert.equal(isStaticOnlyBuild(['-c=production,spa'], staleServerDir), true);
      assert.equal(isStaticOnlyBuild(['--configuration', 'production,ssr'], staleServerDir), false);
      assert.equal(isStaticOnlyBuild([], join(tempDir, 'missing-server')), true);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('preloads top-toolbar brand logo images (plain img & responsive picture) idempotently without touching hero preloads', () => {
    const emptyFonts = { icons: null, latin: null, myanmar: null };
    const plainHtml = [
      '<html lang="en"><head>',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<link rel="preload" href="/images/hero.webp" as="image" fetchpriority="high">',
      '<style>body{}</style>',
      '</head><body>',
      '<img class="brand-link__logo brand-link__logo--wordmark" src="/images/wordmark-logo-22h.svg">',
      '<img class="brand-link__logo brand-link__logo--wordmark" src="/images/wordmark-logo-22h.svg">',
      '<img class="site-footer__logo" src="/images/footer.svg">',
      '</body></html>'
    ].join('');

    assert.deepEqual(extractTopToolbarLogoPreloads(plainHtml), [
      { href: '/images/wordmark-logo-22h.svg', type: 'image/svg+xml' }
    ]);

    const optimized = optimizeHtmlDocumentHead(plainHtml, { fonts: emptyFonts });
    assert.ok(
      optimized.includes('<link rel="preload" href="/images/wordmark-logo-22h.svg" as="image" type="image/svg+xml">')
    );
    assert.ok(optimized.includes('<link rel="preload" href="/images/hero.webp" as="image" fetchpriority="high">'));
    assert.ok(!optimized.includes('href="/images/footer.svg"'));
    assert.ok(optimized.indexOf('href="/images/wordmark-logo-22h.svg"') < optimized.indexOf('<style>'));
    assert.equal(optimizeHtmlDocumentHead(optimized, { fonts: emptyFonts }), optimized);

    const pictureHtml = [
      '<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{}</style></head><body>',
      '<picture class="brand-link__picture">',
      '<source media="(max-width: 767.98px)" srcset="/images/logo-32h.svg" type="image/svg+xml">',
      '<img class="brand-link__logo" src="/images/wordmark-logo-22h.svg">',
      '</picture></body></html>'
    ].join('');

    const optimizedPicture = optimizeHtmlDocumentHead(pictureHtml, { fonts: emptyFonts });
    assert.ok(
      optimizedPicture.includes(
        '<link rel="preload" href="/images/logo-32h.svg" as="image" type="image/svg+xml" media="(max-width: 767.98px)">'
      )
    );
    assert.ok(
      optimizedPicture.includes(
        '<link rel="preload" href="/images/wordmark-logo-22h.svg" as="image" type="image/svg+xml" media="not all and (max-width: 767.98px)">'
      )
    );
    assert.equal(optimizeHtmlDocumentHead(optimizedPicture, { fonts: emptyFonts }), optimizedPicture);
  });
});
