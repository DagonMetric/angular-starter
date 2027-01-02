import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import {
  buildAppearanceInitScript,
  computeAppearanceInitHash,
  findAppearanceInitFiles,
  readAppearanceConfig,
  syncAppearanceInit
} from './sync-appearance-init.mjs';

const REPO_ROOT = resolve(process.cwd());
const CORE_APPEARANCE_FILES = [
  'src/app/core/services/color-mode/color-mode.models.ts',
  'src/app/core/services/color-mode/color-mode.service.ts',
  'src/app/core/services/text-size/text-size.models.ts',
  'src/app/core/services/text-size/text-size.service.ts'
];

function writeFixture(rootDir, relPath, content) {
  const absPath = join(rootDir, relPath);
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content, 'utf8');
}

function createTempProject() {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-appearance-test-'));
  for (const relPath of CORE_APPEARANCE_FILES) {
    cpSync(join(REPO_ROOT, relPath), join(tempDir, relPath), { recursive: true });
  }
  writeFixture(
    tempDir,
    'src/index.html',
    [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <meta name="color-scheme" content="light dark" />',
      '    <meta name="theme-color" content="#005cbb" media="(prefers-color-scheme: light)" />',
      '    <meta name="theme-color" content="#101418" media="(prefers-color-scheme: dark)" />',
      '    <script src="/appearance-init.js" nonce="__CSP_NONCE__"></script>',
      '  </head>',
      '  <body></body>',
      '</html>',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/app.config.ts',
    [
      'export const appConfig = {',
      '  providers: [',
      '    provideAppCoreConfig(APP_CORE_CONFIG_VALUE),',
      '  ]',
      '};',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/config/app-core.config.ts',
    ['export const APP_CORE_CONFIG_VALUE = {', "  storagePrefix: 'app:'", '};', ''].join('\n')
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
  return tempDir;
}

describe('sync-appearance-init generator', () => {
  it('reads defaults from app-core.config.ts, _theme.scss, and service models/services', () => {
    const tempDir = createTempProject();
    try {
      const config = readAppearanceConfig(tempDir);
      assert.equal(config.storagePrefix, 'app:');
      assert.deepEqual(config.themeColors, {
        light: '#faf9fd',
        dark: '#121316',
        background: '#faf9fd'
      });
      assert.deepEqual(config.colorMode, {
        values: ['light', 'dark', 'system'],
        queryParam: 'color-mode',
        storageKey: 'app:color-mode',
        syncColorSchemeMeta: true
      });
      assert.deepEqual(config.textSize, {
        values: ['small', 'default', 'large'],
        queryParam: 'text-size',
        storageKey: 'app:text-size'
      });
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('inlines the anti-FOUC script into src/index.html, removes legacy public files, and passes --check', () => {
    const tempDir = createTempProject();
    try {
      writeFixture(tempDir, 'public/appearance-init-DEADBEEF.js', '// stale\n');

      const result = syncAppearanceInit(tempDir);
      assert.match(result.fileName, /^appearance-init-[0-9A-F]{8}\.js$/);
      assert.equal(result.hash, computeAppearanceInitHash(result.content));
      assert.deepEqual(findAppearanceInitFiles(join(tempDir, 'public')), []);
      assert.deepEqual(result.removedFiles, ['appearance-init-DEADBEEF.js']);

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(indexHtml.includes('<!-- appearance-init:start -->'));
      assert.ok(indexHtml.includes('<script nonce="__CSP_NONCE__">'));
      assert.ok(indexHtml.includes("resolvePreference(['light', 'dark', 'system'], 'color-mode', 'app:color-mode')"));
      assert.ok(indexHtml.includes('<!-- appearance-init:end -->'));
      assert.ok(!indexHtml.includes('src="/appearance-init'));

      // Second run should be a complete no-op and pass --check
      const checkResult = syncAppearanceInit(tempDir, { check: true });
      assert.equal(checkResult.inSync, true);
      assert.deepEqual(checkResult.issues, []);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('updates inline script in src/index.html when storagePrefix, queryParam, or provider overrides change', () => {
    const tempDir = createTempProject();
    try {
      const initial = syncAppearanceInit(tempDir);

      // Change storagePrefix in app-core.config.ts
      const appCoreConfigPath = join(tempDir, 'src', 'app', 'config', 'app-core.config.ts');
      writeFileSync(
        appCoreConfigPath,
        readFileSync(appCoreConfigPath, 'utf8').replace("storagePrefix: 'app:'", "storagePrefix: 'acme:'"),
        'utf8'
      );

      // Add provider overrides in app.config.ts
      const appConfigPath = join(tempDir, 'src', 'app', 'app.config.ts');
      writeFileSync(
        appConfigPath,
        readFileSync(appConfigPath, 'utf8').replace(
          'provideAppCoreConfig(APP_CORE_CONFIG_VALUE),',
          [
            'provideAppCoreConfig(APP_CORE_CONFIG_VALUE),',
            "provideColorModeConfig({ queryParam: 'theme', storageKey: 'custom:theme', syncColorSchemeMeta: false }),",
            "provideTextSizeConfig({ queryParam: 'font' }),"
          ].join('\n    ')
        ),
        'utf8'
      );

      // Check mode should report out-of-sync before regenerating
      const checkBefore = syncAppearanceInit(tempDir, { check: true });
      assert.equal(checkBefore.inSync, false);
      assert.ok(checkBefore.issues.length > 0);

      // Regenerate
      const updated = syncAppearanceInit(tempDir);
      assert.notEqual(updated.hash, initial.hash);
      assert.equal(existsSync(join(tempDir, 'public', updated.fileName)), false);

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(indexHtml.includes("resolvePreference(['light', 'dark', 'system'], 'theme', 'custom:theme')"));
      assert.ok(!indexHtml.includes('meta[name="color-scheme"]'));
      assert.ok(indexHtml.includes("resolvePreference(['small', 'default', 'large'], 'font', 'acme:text-size')"));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('syncs _theme.scss surface color changes to inline appearance-init and src/index.html', () => {
    const tempDir = createTempProject();
    try {
      const themeScssPath = join(tempDir, 'src', 'app', 'styles', '_theme.scss');
      writeFileSync(
        themeScssPath,
        readFileSync(themeScssPath, 'utf8').replaceAll('#faf9fd', '#112233').replaceAll('#121316', '#0a0b0c'),
        'utf8'
      );

      const checkBefore = syncAppearanceInit(tempDir, { check: true });
      assert.equal(checkBefore.inSync, false);
      assert.ok(checkBefore.issues.some((i) => i.includes('light theme-color')));
      assert.ok(checkBefore.issues.some((i) => i.includes('dark theme-color')));

      const updated = syncAppearanceInit(tempDir);
      assert.equal(updated.updatedIndexHtml, true);

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(
        indexHtml.includes('<meta name="theme-color" content="#112233" media="(prefers-color-scheme: light)" />')
      );
      assert.ok(
        indexHtml.includes('<meta name="theme-color" content="#0a0b0c" media="(prefers-color-scheme: dark)" />')
      );
      assert.ok(indexHtml.includes("lightThemeMeta.setAttribute('data-theme-color', '#112233')"));
      assert.ok(indexHtml.includes("darkThemeMeta.setAttribute('data-theme-color', '#0a0b0c')"));
      assert.ok(indexHtml.includes("colorMode === 'dark' ? '#0a0b0c' : '#112233'"));
      assert.ok(indexHtml.includes("colorMode === 'light' ? '#112233' : '#0a0b0c'"));

      const checkAfter = syncAppearanceInit(tempDir, { check: true });
      assert.equal(checkAfter.inSync, true);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('produces deterministic script content matching buildAppearanceInitScript', () => {
    const script = buildAppearanceInitScript({
      storagePrefix: 'demo:',
      themeColors: {
        light: '#005cbb',
        dark: '#101418',
        background: '#ffffff'
      },
      colorMode: {
        values: ['light', 'dark', 'system'],
        queryParam: 'color-mode',
        storageKey: 'demo:color-mode',
        syncColorSchemeMeta: true
      },
      textSize: {
        values: ['small', 'default', 'large'],
        queryParam: 'text-size',
        storageKey: 'demo:text-size'
      }
    });
    assert.ok(script.startsWith('// Generated by scripts/sync-appearance-init.mjs'));
    assert.ok(script.includes("resolvePreference(['light', 'dark', 'system'], 'color-mode', 'demo:color-mode')"));
    assert.ok(script.includes("resolvePreference(['small', 'default', 'large'], 'text-size', 'demo:text-size')"));
  });
});
