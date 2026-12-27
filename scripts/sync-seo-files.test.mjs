import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  extractIndexableServerRoutePaths,
  normalizeSiteUrl,
  resolveEnvironmentSiteUrl,
  rewriteRobotsTxtSiteUrl,
  rewriteSitemapXmlSiteUrl,
  syncSeoFiles,
  syncSitemapLastMod
} from './sync-seo-files.mjs';

function createTempWorkspace(options = {}) {
  const rootDir = mkdtempSync(join(tmpdir(), 'angular-starter-seo-sync-'));
  const envDir = join(rootDir, 'src', 'environments');
  const publicDir = join(rootDir, 'public');
  mkdirSync(envDir, { recursive: true });
  mkdirSync(publicDir, { recursive: true });

  writeFileSync(
    join(envDir, 'environment.base.ts'),
    `export const BASE_ENVIRONMENT = {\n  siteUrl: resolveSiteUrl('${options.baseSiteUrl ?? 'http://localhost:4200'}')\n};\n`,
    'utf8'
  );
  writeFileSync(
    join(envDir, 'environment.development.ts'),
    options.devSiteUrl
      ? `export const environment = {\n  siteUrl: resolveSiteUrl('${options.devSiteUrl}')\n};\n`
      : `export const environment = {\n  ...BASE_ENVIRONMENT\n};\n`,
    'utf8'
  );
  writeFileSync(
    join(envDir, 'environment.production.ts'),
    `export const environment = {\n  ...BASE_ENVIRONMENT,\n  siteUrl: resolveSiteUrl('${options.prodSiteUrl ?? 'https://prod.example.com'}')\n};\n`,
    'utf8'
  );

  writeFileSync(
    join(publicDir, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${options.robotsSiteUrl ?? 'https://old.example.com'}/sitemap.xml\n`,
    'utf8'
  );

  const sitemapOrigin = options.sitemapSiteUrl ?? 'https://old.example.com';
  writeFileSync(
    join(publicDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
      `  <url>\n` +
      `    <loc>${sitemapOrigin}/</loc>\n` +
      `    <xhtml:link rel="alternate" hreflang="en" href="${sitemapOrigin}/" />\n` +
      `    <xhtml:link rel="alternate" hreflang="my" href="${sitemapOrigin}/my" />\n` +
      `  </url>\n` +
      `  <url>\n` +
      `    <loc>${sitemapOrigin}/about</loc>\n` +
      `    <xhtml:link rel="alternate" hreflang="en" href="${sitemapOrigin}/about" />\n` +
      `    <xhtml:link rel="alternate" hreflang="my" href="${sitemapOrigin}/my/about" />\n` +
      `  </url>\n` +
      `</urlset>\n`,
    'utf8'
  );

  return rootDir;
}

describe('sync-seo-files script', () => {
  it('validates and normalizes HTTP(S) site URLs', () => {
    assert.equal(normalizeSiteUrl('https://example.com///'), 'https://example.com');
    assert.equal(normalizeSiteUrl('  http://localhost:4200/  '), 'http://localhost:4200');
    assert.throws(() => normalizeSiteUrl(''), /must not be empty/);
    assert.throws(() => normalizeSiteUrl('not-a-url'), /Invalid URL/);
    assert.throws(() => normalizeSiteUrl('ftp://example.com'), /Invalid URL protocol/);
  });

  it('resolves environment siteUrl based on build configuration', () => {
    const rootDir = createTempWorkspace({
      baseSiteUrl: 'http://localhost:4200',
      prodSiteUrl: 'https://prod.example.com'
    });
    try {
      assert.equal(resolveEnvironmentSiteUrl(rootDir, 'production'), 'https://prod.example.com');
      assert.equal(resolveEnvironmentSiteUrl(rootDir, 'production,static'), 'https://prod.example.com');
      assert.equal(resolveEnvironmentSiteUrl(rootDir, 'development'), 'http://localhost:4200');
    } finally {
      rmSync(rootDir, { recursive: true, force: true });
    }
  });

  it('rewrites robots.txt Sitemap URLs while preserving other directives', () => {
    const input = 'User-agent: *\nAllow: /\n\nSitemap: https://old.example.com/sitemap.xml\n';
    const output = rewriteRobotsTxtSiteUrl(input, 'https://staging.example.com/');
    assert.equal(output, 'User-agent: *\nAllow: /\n\nSitemap: https://staging.example.com/sitemap.xml\n');
  });

  it('rewrites all <loc> and hreflang href URLs in sitemap.xml while preserving paths', () => {
    const input =
      '<url><loc>https://old.example.com/</loc><xhtml:link rel="alternate" hreflang="my" href="https://old.example.com/my/about" /></url>';
    const output = rewriteSitemapXmlSiteUrl(input, 'http://localhost:4200/');
    assert.equal(
      output,
      '<url><loc>http://localhost:4200/</loc><xhtml:link rel="alternate" hreflang="my" href="http://localhost:4200/my/about" /></url>'
    );
  });

  it('detects drift in --check mode without modifying disk and updates files when syncing', () => {
    const rootDir = createTempWorkspace({
      prodSiteUrl: 'https://prod.example.com',
      robotsSiteUrl: 'https://stale.example.com',
      sitemapSiteUrl: 'https://stale.example.com'
    });
    try {
      const checkBefore = syncSeoFiles(rootDir, { check: true });
      assert.equal(checkBefore.inSync, false);
      assert.equal(checkBefore.issues.length, 2);
      assert.match(readFileSync(join(rootDir, 'public', 'robots.txt'), 'utf8'), /stale\.example\.com/);

      const synced = syncSeoFiles(rootDir);
      assert.equal(synced.siteUrl, 'https://prod.example.com');
      assert.deepEqual(synced.updatedFiles, ['public/robots.txt', 'public/sitemap.xml']);

      const robotsAfter = readFileSync(join(rootDir, 'public', 'robots.txt'), 'utf8');
      const sitemapAfter = readFileSync(join(rootDir, 'public', 'sitemap.xml'), 'utf8');
      assert.match(robotsAfter, /Sitemap: https:\/\/prod\.example\.com\/sitemap\.xml/);
      assert.ok(!robotsAfter.includes('stale.example.com'));
      assert.ok(sitemapAfter.includes('<loc>https://prod.example.com/</loc>'));
      assert.ok(sitemapAfter.includes('href="https://prod.example.com/my/about"'));
      assert.ok(!sitemapAfter.includes('stale.example.com'));

      const checkAfter = syncSeoFiles(rootDir, { check: true });
      assert.equal(checkAfter.inSync, true);
      assert.equal(checkAfter.issues.length, 0);
    } finally {
      rmSync(rootDir, { recursive: true, force: true });
    }
  });

  it('supports syncing a custom target directory with an explicit siteUrl override', () => {
    const rootDir = createTempWorkspace({
      prodSiteUrl: 'https://prod.example.com',
      robotsSiteUrl: 'https://prod.example.com',
      sitemapSiteUrl: 'https://prod.example.com'
    });
    try {
      const distDir = join(rootDir, 'dist', 'app', 'browser');
      mkdirSync(distDir, { recursive: true });
      writeFileSync(join(distDir, 'robots.txt'), readFileSync(join(rootDir, 'public', 'robots.txt'), 'utf8'), 'utf8');
      writeFileSync(join(distDir, 'sitemap.xml'), readFileSync(join(rootDir, 'public', 'sitemap.xml'), 'utf8'), 'utf8');

      const result = syncSeoFiles(rootDir, {
        targetDir: distDir,
        siteUrl: 'https://staging.example.com/'
      });

      assert.equal(result.siteUrl, 'https://staging.example.com');
      assert.match(readFileSync(join(distDir, 'robots.txt'), 'utf8'), /https:\/\/staging\.example\.com\/sitemap\.xml/);
      assert.ok(readFileSync(join(distDir, 'sitemap.xml'), 'utf8').includes('<loc>https://staging.example.com/</loc>'));
      // Tracked public/ files remain untouched
      assert.match(
        readFileSync(join(rootDir, 'public', 'robots.txt'), 'utf8'),
        /https:\/\/prod\.example\.com\/sitemap\.xml/
      );
    } finally {
      rmSync(rootDir, { recursive: true, force: true });
    }
  });

  it('syncs <lastmod> from releaseDate and reports missing indexable routes from app.routes.server.ts', () => {
    const rootDir = createTempWorkspace({
      prodSiteUrl: 'https://prod.example.com',
      robotsSiteUrl: 'https://prod.example.com',
      sitemapSiteUrl: 'https://prod.example.com'
    });
    try {
      writeFileSync(
        join(rootDir, 'src', 'environments', 'environment.base.ts'),
        `export const BASE_ENVIRONMENT = {\n  releaseDate: '2026-12-26T00:00:00Z',\n  siteUrl: resolveSiteUrl('http://localhost:4200')\n};\n`,
        'utf8'
      );
      const appDir = join(rootDir, 'src', 'app');
      mkdirSync(appDir, { recursive: true });
      writeFileSync(
        join(appDir, 'app.routes.server.ts'),
        [
          'export const serverRoutes = [',
          "  { path: '' },",
          "  { path: 'about' },",
          "  { path: 'privacy' },",
          "  { path: '404' },",
          "  { path: '**' }",
          '];',
          ''
        ].join('\n'),
        'utf8'
      );

      assert.deepEqual(extractIndexableServerRoutePaths(rootDir), ['/', '/about', '/privacy']);
      assert.ok(
        syncSitemapLastMod('<url>\n  <loc>https://prod.example.com/</loc>\n</url>', '2026-12-26').includes(
          '<lastmod>2026-12-26</lastmod>'
        )
      );

      const synced = syncSeoFiles(rootDir);
      assert.equal(synced.inSync, false);
      assert.ok(synced.issues.some((msg) => msg.includes('missing indexable route "/privacy"')));
      assert.ok(readFileSync(join(rootDir, 'public', 'sitemap.xml'), 'utf8').includes('<lastmod>2026-12-26</lastmod>'));
    } finally {
      rmSync(rootDir, { recursive: true, force: true });
    }
  });

  it('preserves externally managed per-URL <lastmod> timestamps when preserve-lastmod marker is present', () => {
    const rootDir = createTempWorkspace({
      prodSiteUrl: 'https://prod.example.com',
      robotsSiteUrl: 'https://prod.example.com',
      sitemapSiteUrl: 'https://old.example.com'
    });
    try {
      writeFileSync(
        join(rootDir, 'src', 'environments', 'environment.base.ts'),
        `export const BASE_ENVIRONMENT = {\n  releaseDate: '2026-12-24T00:00:00Z',\n  siteUrl: resolveSiteUrl('http://localhost:4200')\n};\n`,
        'utf8'
      );
      writeFileSync(
        join(rootDir, 'public', 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<!-- sync-seo-files:preserve-lastmod -->\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url>\n` +
          `    <loc>https://old.example.com/</loc>\n` +
          `    <lastmod>2026-12-25T00:00:00Z</lastmod>\n` +
          `  </url>\n` +
          `</urlset>\n`,
        'utf8'
      );

      syncSeoFiles(rootDir);
      const updated = readFileSync(join(rootDir, 'public', 'sitemap.xml'), 'utf8');
      assert.ok(updated.includes('<loc>https://prod.example.com/</loc>'));
      assert.ok(updated.includes('<lastmod>2026-12-25T00:00:00Z</lastmod>'));
      assert.ok(!updated.includes('<lastmod>2026-12-24</lastmod>'));
    } finally {
      rmSync(rootDir, { recursive: true, force: true });
    }
  });
});
