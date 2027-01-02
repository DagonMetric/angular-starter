import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';

import { readPwaConfig, syncPwaFiles } from './sync-pwa.mjs';

function writeFixture(rootDir, relPath, content) {
  const absPath = join(rootDir, relPath);
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content, 'utf8');
}

function createTempProject() {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-pwa-test-'));
  writeFixture(
    tempDir,
    'src/index.html',
    [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <meta charset="utf-8" />',
      '    <title>Fixture Starter</title>',
      '    <link rel="icon" href="/favicon.ico" />',
      '    <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />',
      '    <meta name="theme-color" content="#005cbb" media="(prefers-color-scheme: light)" />',
      '    <!-- pwa:start -->',
      '    <!-- pwa:end -->',
      '  </head>',
      '  <body></body>',
      '</html>',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/config/app-core.config.ts',
    [
      'export const APP_CORE_CONFIG_VALUE = {',
      "  titleKey: 'site.title',",
      "  descriptionKey: 'site.description',",
      "  defaultLanguage: 'en',",
      '  pwa: false',
      '};',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/styles/_theme.scss',
    [
      "@use '@angular/material' as mat;",
      'html {',
      '  @include mat.theme((color: (primary: mat.$azure-palette)));',
      '  @include mat.theme-overrides((',
      '    surface: light-dark(#faf9fd, #121316),',
      '    background: light-dark(#faf9fd, #121316)',
      '  ));',
      '}',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/config/i18n/en.ts',
    [
      'export const EN_TRANSLATIONS = {',
      "  'site.title': 'Fixture Starter',",
      "  'site.description':",
      "    'White-label Angular Material (M3) SSR starter fixture.'",
      '};',
      ''
    ].join('\n')
  );
  return tempDir;
}

describe('sync-pwa script', () => {
  it('reads pwa flag, localized name/shortName/description, and theme colors from _theme.scss', () => {
    const tempDir = createTempProject();
    try {
      const config = readPwaConfig(tempDir);
      assert.equal(config.enabled, false);
      assert.equal(config.defaultLanguage, 'en');
      assert.equal(config.name, 'Fixture Starter');
      assert.equal(config.shortName, 'Fixture Starter');
      assert.ok(config.description.includes('Angular Material (M3)'));
      assert.equal(config.themeColor, '#faf9fd');
      assert.equal(config.backgroundColor, '#faf9fd');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('syncs name, short_name, description, theme_color, background_color, and index.html tags when pwa is true', () => {
    const tempDir = createTempProject();
    try {
      const appCoreConfigPath = join(tempDir, 'src', 'app', 'config', 'app-core.config.ts');
      const themeScssPath = join(tempDir, 'src', 'app', 'styles', '_theme.scss');
      const enPath = join(tempDir, 'src', 'app', 'config', 'i18n', 'en.ts');
      const manifestPath = join(tempDir, 'public', 'manifest.webmanifest');

      // Enable PWA and create initial manifest
      writeFileSync(
        appCoreConfigPath,
        readFileSync(appCoreConfigPath, 'utf8').replace('pwa: false', 'pwa: true'),
        'utf8'
      );
      syncPwaFiles(tempDir);

      // Add a custom manifest field to verify preservation
      const originalManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      originalManifest.categories = ['productivity'];
      writeFileSync(manifestPath, `${JSON.stringify(originalManifest, null, 2)}\n`, 'utf8');

      writeFileSync(
        appCoreConfigPath,
        readFileSync(appCoreConfigPath, 'utf8').replace(
          "titleKey: 'site.title',",
          "titleKey: 'site.title',\n  shortTitleKey: 'site.shortTitle',"
        ),
        'utf8'
      );

      writeFileSync(
        themeScssPath,
        readFileSync(themeScssPath, 'utf8')
          .replace('surface: light-dark(#faf9fd, #121316)', 'surface: light-dark(#112233, #121316)')
          .replace('background: light-dark(#faf9fd, #121316)', 'background: light-dark(#f5f5f5, #121316)'),
        'utf8'
      );

      writeFileSync(
        enPath,
        readFileSync(enPath, 'utf8')
          .replace("'site.title': 'Fixture Starter',", "'site.title': 'Acme Portal',\n  'site.shortTitle': 'Acme',")
          .replace(/'site\.description':\s*\n\s*'[^']*'/, "'site.description': 'Acme enterprise portal app.'"),
        'utf8'
      );

      const checkBefore = syncPwaFiles(tempDir, { check: true });
      assert.equal(checkBefore.inSync, false);
      assert.ok(checkBefore.issues.length >= 2);

      const synced = syncPwaFiles(tempDir);
      assert.equal(synced.updatedManifest, true);
      assert.equal(synced.updatedIndexHtml, true);
      assert.equal(synced.removedManifest, false);

      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      assert.equal(manifest.name, 'Acme Portal');
      assert.equal(manifest.short_name, 'Acme');
      assert.equal(manifest.description, 'Acme enterprise portal app.');
      assert.equal(manifest.theme_color, '#112233');
      assert.equal(manifest.background_color, '#f5f5f5');
      assert.deepEqual(manifest.categories, ['productivity']);

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(indexHtml.includes('<link rel="manifest" href="/manifest.webmanifest" />'));
      assert.equal(indexHtml.match(/rel="apple-touch-icon"/g)?.length, 1);
      assert.ok(indexHtml.includes('<meta name="apple-mobile-web-app-title" content="Acme" />'));

      const checkAfter = syncPwaFiles(tempDir, { check: true });
      assert.equal(checkAfter.inSync, true);
      assert.deepEqual(checkAfter.issues, []);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('removes public/manifest.webmanifest and PWA tags from src/index.html when pwa is false, and restores them when re-enabled', () => {
    const tempDir = createTempProject();
    try {
      const appCoreConfigPath = join(tempDir, 'src', 'app', 'config', 'app-core.config.ts');
      const manifestPath = join(tempDir, 'public', 'manifest.webmanifest');
      const indexHtmlPath = join(tempDir, 'src', 'index.html');

      // Enable PWA first so manifest.webmanifest and HTML tags exist
      writeFileSync(
        appCoreConfigPath,
        readFileSync(appCoreConfigPath, 'utf8').replace('pwa: false', 'pwa: true'),
        'utf8'
      );
      syncPwaFiles(tempDir);
      assert.equal(existsSync(manifestPath), true);

      // Disable PWA
      writeFileSync(
        appCoreConfigPath,
        readFileSync(appCoreConfigPath, 'utf8').replace('pwa: true', 'pwa: false'),
        'utf8'
      );

      const checkDisabled = syncPwaFiles(tempDir, { check: true });
      assert.equal(checkDisabled.inSync, false);
      assert.ok(checkDisabled.issues.some((i) => i.includes('manifest.webmanifest')));
      assert.ok(checkDisabled.issues.some((i) => i.includes('src/index.html')));

      const disabledResult = syncPwaFiles(tempDir);
      assert.equal(disabledResult.removedManifest, true);
      assert.equal(disabledResult.updatedIndexHtml, true);
      assert.equal(existsSync(manifestPath), false);

      const disabledHtml = readFileSync(indexHtmlPath, 'utf8');
      assert.equal(disabledHtml.includes('manifest.webmanifest'), false);
      assert.equal(disabledHtml.includes('apple-mobile-web-app-title'), false);
      // Regular favicons, apple-touch-icon, and theme-color metas must remain intact
      assert.ok(disabledHtml.includes('href="/favicon.ico"'));
      assert.ok(
        disabledHtml.includes('<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />')
      );
      assert.ok(disabledHtml.includes('name="theme-color"'));

      const checkDisabledAfter = syncPwaFiles(tempDir, { check: true });
      assert.equal(checkDisabledAfter.inSync, true);

      // Re-enable PWA -> regenerates manifest.webmanifest and restores HTML tags
      writeFileSync(
        appCoreConfigPath,
        readFileSync(appCoreConfigPath, 'utf8').replace('pwa: false', 'pwa: true'),
        'utf8'
      );

      const reenabledResult = syncPwaFiles(tempDir);
      assert.equal(reenabledResult.updatedManifest, true);
      assert.equal(reenabledResult.updatedIndexHtml, true);
      assert.equal(existsSync(manifestPath), true);

      const restoredManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      assert.equal(restoredManifest.name, 'Fixture Starter');
      assert.equal(restoredManifest.short_name, 'Fixture Starter');
      assert.equal(restoredManifest.theme_color, '#faf9fd');
      assert.equal(restoredManifest.background_color, '#faf9fd');

      const restoredHtml = readFileSync(indexHtmlPath, 'utf8');
      assert.ok(restoredHtml.includes('<link rel="manifest" href="/manifest.webmanifest" />'));
      assert.ok(restoredHtml.includes('<meta name="apple-mobile-web-app-title" content="Fixture Starter" />'));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
