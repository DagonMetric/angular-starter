import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  detectProductionAnalyticsFlags,
  extractInlineScriptHashesFromHtml,
  hashInlineScript,
  isExecutableInlineScript,
  syncFirebaseCsp,
  updateCspScriptSrcHashes
} from './sync-firebase-csp.mjs';

describe('sync-firebase-csp script', () => {
  it('distinguishes executable inline scripts from external and data-block scripts', () => {
    assert.equal(isExecutableInlineScript(''), true);
    assert.equal(isExecutableInlineScript(' nonce="__CSP_NONCE__"'), true);
    assert.equal(isExecutableInlineScript(' type="text/javascript" id="ng-event-dispatch-contract"'), true);
    assert.equal(isExecutableInlineScript(' type="module"'), true);

    assert.equal(isExecutableInlineScript(' src="/appearance-init-225E820C.js"'), false);
    assert.equal(isExecutableInlineScript(' id="app-seo-json-ld" type="application/ld+json"'), false);
    assert.equal(isExecutableInlineScript(' id="ng-state" type="application/json"'), false);
  });

  it('extracts sorted SHA-256 hashes for executable inline scripts and ignores data blocks', () => {
    const html = [
      '<html><head>',
      '<script src="/appearance-init.js" nonce="__CSP_NONCE__"></script>',
      '<script id="app-seo-json-ld" type="application/ld+json">{"@type":"WebPage"}</script>',
      '</head><body>',
      '<script type="text/javascript" id="ng-event-dispatch-contract" nonce="__CSP_NONCE__">window.__a=1;\r\n</script>',
      '<script nonce="__CSP_NONCE__">window.__b=2;</script>',
      '<script id="ng-state" type="application/json">{"state":true}</script>',
      '</body></html>'
    ].join('');

    const hashes = extractInlineScriptHashesFromHtml(html);
    assert.deepEqual(hashes, [hashInlineScript('window.__a=1;\n'), hashInlineScript('window.__b=2;')].sort());
  });

  it('replaces stale sha256 tokens in script-src while preserving other CSP tokens', () => {
    const csp =
      "default-src 'self'; script-src 'self' https://www.googletagmanager.com 'sha256-oldHash123='; style-src 'self' 'unsafe-inline'";

    const updated = updateCspScriptSrcHashes(csp, ["'sha256-bbb='", "'sha256-aaa='"]);
    assert.equal(
      updated,
      "default-src 'self'; script-src 'self' https://www.googletagmanager.com 'sha256-aaa=' 'sha256-bbb='; style-src 'self' 'unsafe-inline'"
    );
  });

  it('syncs hashes across nested prerendered HTML files and stays idempotent', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'sync-firebase-csp-'));
    try {
      const distDir = join(tempDir, 'dist');
      const aboutDir = join(distDir, 'about');
      mkdirSync(aboutDir, { recursive: true });

      writeFileSync(
        join(distDir, 'index.html'),
        '<html><body><script>window.__home=1;</script><script id="ng-state" type="application/json">{}</script></body></html>',
        'utf8'
      );
      writeFileSync(
        join(aboutDir, 'index.html'),
        '<html><body><script>window.__home=1;</script><script>window.__about=2;</script></body></html>',
        'utf8'
      );

      const firebaseJsonPath = join(tempDir, 'firebase.json');
      writeFileSync(
        firebaseJsonPath,
        `${JSON.stringify(
          {
            hosting: {
              public: 'dist/app/browser',
              ignore: ['firebase.json', '**/.*'],
              headers: [
                {
                  source: '**',
                  headers: [
                    {
                      key: 'Content-Security-Policy',
                      value: "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self'"
                    }
                  ]
                }
              ]
            }
          },
          null,
          2
        )}\n`,
        'utf8'
      );

      const checkBefore = syncFirebaseCsp({ distDir, firebaseJsonPath, check: true });
      assert.equal(checkBefore.changed, true);
      assert.equal(checkBefore.hashes.length, 2);

      const firstSync = syncFirebaseCsp({ distDir, firebaseJsonPath });
      assert.equal(firstSync.changed, true);

      const secondSync = syncFirebaseCsp({ distDir, firebaseJsonPath });
      assert.equal(secondSync.changed, false);

      const saved = JSON.parse(readFileSync(firebaseJsonPath, 'utf8'));
      const savedCsp = saved.hosting.headers[0].headers[0].value;
      assert.ok(savedCsp.includes(hashInlineScript('window.__home=1;')));
      assert.ok(savedCsp.includes(hashInlineScript('window.__about=2;')));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('syncs analytics CSP origins dynamically from environment.production.ts', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'sync-firebase-csp-analytics-'));
    try {
      const envDir = join(tempDir, 'src', 'environments');
      mkdirSync(envDir, { recursive: true });
      writeFileSync(
        join(envDir, 'environment.production.ts'),
        'export const environment = { gtagMeasurementId: null, firebaseConfig: null };\n',
        'utf8'
      );

      const flags = detectProductionAnalyticsFlags(tempDir);
      assert.deepEqual(flags, { enableGtag: false, enableFirebaseAnalytics: false });

      const csp =
        "default-src 'self'; script-src 'self' https://www.googletagmanager.com; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; connect-src 'self' https://*.google-analytics.com https://firebaseinstallations.googleapis.com";
      const cleaned = updateCspScriptSrcHashes(csp, ["'sha256-abc='"], flags);
      assert.equal(
        cleaned,
        "default-src 'self'; script-src 'self' 'sha256-abc='; img-src 'self' data:; connect-src 'self'"
      );
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('preserves and inserts Trusted Types directives before upgrade-insecure-requests when enabled', () => {
    const baseCsp = "default-src 'self'; script-src 'self'; upgrade-insecure-requests";
    const withTt = updateCspScriptSrcHashes(baseCsp, ["'sha256-xyz='"], null, { trustedTypes: true });
    assert.equal(
      withTt,
      "default-src 'self'; script-src 'self' 'sha256-xyz='; trusted-types angular angular#bundler angular#components app#seo-json-ld app#gtag firebase-js-sdk-policy goog#html; require-trusted-types-for 'script'; upgrade-insecure-requests"
    );

    // Merges existing custom trusted-types policy without losing it
    const customCsp =
      "default-src 'self'; script-src 'self'; trusted-types custom#policy angular; require-trusted-types-for 'script'; upgrade-insecure-requests";
    const merged = updateCspScriptSrcHashes(customCsp, ["'sha256-xyz='"], null, { trustedTypes: true });
    assert.ok(merged.includes('trusted-types custom#policy angular angular#bundler'));
    assert.ok(merged.includes("require-trusted-types-for 'script'"));
  });
});
