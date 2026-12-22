import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import {
  buildAppearanceInitScript,
  computeAppearanceInitHash,
  findAppearanceInitFiles,
  readAppearanceConfig,
  syncAppearanceInit
} from './sync-appearance-init.mjs';

const REPO_ROOT = resolve(process.cwd());
const SOURCE_FILES = [
  'src/index.html',
  'public/manifest.webmanifest',
  'src/app/app.config.ts',
  'src/app/config/site.config.ts',
  'src/app/core/services/color-mode/color-mode.models.ts',
  'src/app/core/services/color-mode/color-mode.service.ts',
  'src/app/core/services/text-size/text-size.models.ts',
  'src/app/core/services/text-size/text-size.service.ts'
];

function createTempProject() {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-appearance-test-'));
  for (const relPath of SOURCE_FILES) {
    cpSync(join(REPO_ROOT, relPath), join(tempDir, relPath), { recursive: true });
  }
  const existingPublic = findAppearanceInitFiles(join(REPO_ROOT, 'public'));
  for (const fileName of existingPublic) {
    cpSync(join(REPO_ROOT, 'public', fileName), join(tempDir, 'public', fileName));
  }
  return tempDir;
}

describe('sync-appearance-init generator', () => {
  it('reads defaults from site.config.ts and service models/services', () => {
    const tempDir = createTempProject();
    try {
      const config = readAppearanceConfig(tempDir);
      assert.equal(config.storagePrefix, 'app:');
      assert.deepEqual(config.themeColors, {
        light: '#005cbb',
        dark: '#101418',
        background: '#ffffff'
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

  it('generates a hashed file, removes stale files, and updates src/index.html', () => {
    const tempDir = createTempProject();
    try {
      const result = syncAppearanceInit(tempDir);
      assert.match(result.fileName, /^appearance-init-[0-9A-F]{8}\.js$/);
      assert.equal(result.hash, computeAppearanceInitHash(result.content));
      assert.deepEqual(findAppearanceInitFiles(join(tempDir, 'public')), [result.fileName]);

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(indexHtml.includes(`<script src="/${result.fileName}" nonce="__CSP_NONCE__"></script>`));

      // Second run should be a complete no-op and pass --check
      const checkResult = syncAppearanceInit(tempDir, { check: true });
      assert.equal(checkResult.inSync, true);
      assert.deepEqual(checkResult.issues, []);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('regenerates with a new hash when storagePrefix, queryParam, or provider overrides change', () => {
    const tempDir = createTempProject();
    try {
      const initial = syncAppearanceInit(tempDir);

      // Change storagePrefix in site.config.ts
      const siteConfigPath = join(tempDir, 'src', 'app', 'config', 'site.config.ts');
      writeFileSync(
        siteConfigPath,
        readFileSync(siteConfigPath, 'utf8').replace("storagePrefix: 'app:'", "storagePrefix: 'acme:'"),
        'utf8'
      );

      // Add provider overrides in app.config.ts
      const appConfigPath = join(tempDir, 'src', 'app', 'app.config.ts');
      writeFileSync(
        appConfigPath,
        readFileSync(appConfigPath, 'utf8').replace(
          'provideSiteConfig(SITE_CONFIG_VALUE),',
          [
            'provideSiteConfig(SITE_CONFIG_VALUE),',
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
      assert.notEqual(updated.fileName, initial.fileName);
      assert.equal(existsSync(join(tempDir, 'public', initial.fileName)), false);
      assert.equal(existsSync(join(tempDir, 'public', updated.fileName)), true);

      const generatedJs = readFileSync(join(tempDir, 'public', updated.fileName), 'utf8');
      assert.ok(generatedJs.includes("resolvePreference(['light', 'dark', 'system'], 'theme', 'custom:theme')"));
      assert.ok(!generatedJs.includes('meta[name="color-scheme"]'));
      assert.ok(generatedJs.includes("resolvePreference(['small', 'default', 'large'], 'font', 'acme:text-size')"));

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(indexHtml.includes(`<script src="/${updated.fileName}" nonce="__CSP_NONCE__"></script>`));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('syncs themeColors changes to appearance-init, src/index.html, and public/manifest.webmanifest', () => {
    const tempDir = createTempProject();
    try {
      const siteConfigPath = join(tempDir, 'src', 'app', 'config', 'site.config.ts');
      writeFileSync(
        siteConfigPath,
        readFileSync(siteConfigPath, 'utf8')
          .replace("light: '#005cbb'", "light: '#112233'")
          .replace("dark: '#101418'", "dark: '#0a0b0c'")
          .replace("background: '#ffffff'", "background: '#fafafa'"),
        'utf8'
      );

      const checkBefore = syncAppearanceInit(tempDir, { check: true });
      assert.equal(checkBefore.inSync, false);
      assert.ok(checkBefore.issues.some((i) => i.includes('light theme-color')));
      assert.ok(checkBefore.issues.some((i) => i.includes('dark theme-color')));
      assert.ok(checkBefore.issues.some((i) => i.includes('manifest.webmanifest')));

      const updated = syncAppearanceInit(tempDir);
      assert.equal(updated.updatedIndexHtml, true);
      assert.equal(updated.updatedManifest, true);

      const indexHtml = readFileSync(join(tempDir, 'src', 'index.html'), 'utf8');
      assert.ok(
        indexHtml.includes('<meta name="theme-color" content="#112233" media="(prefers-color-scheme: light)" />')
      );
      assert.ok(
        indexHtml.includes('<meta name="theme-color" content="#0a0b0c" media="(prefers-color-scheme: dark)" />')
      );

      const manifest = JSON.parse(readFileSync(join(tempDir, 'public', 'manifest.webmanifest'), 'utf8'));
      assert.equal(manifest.theme_color, '#112233');
      assert.equal(manifest.background_color, '#fafafa');

      const generatedJs = readFileSync(join(tempDir, 'public', updated.fileName), 'utf8');
      assert.ok(generatedJs.includes("colorMode === 'dark' ? '#0a0b0c' : '#112233'"));
      assert.ok(generatedJs.includes("colorMode === 'light' ? '#112233' : '#0a0b0c'"));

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
