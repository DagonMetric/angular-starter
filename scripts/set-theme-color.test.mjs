import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import {
  BUILT_IN_PALETTES,
  applyThemeColorToDir,
  normalizeHexColor,
  parsePaletteInput,
  readCurrentThemePalettes
} from './set-theme-color.mjs';
import { findAppearanceInitFiles } from './sync-appearance-init.mjs';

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

function createTempProject({ pwa = false } = {}) {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-theme-test-'));
  for (const relPath of CORE_APPEARANCE_FILES) {
    cpSync(join(REPO_ROOT, relPath), join(tempDir, relPath), { recursive: true });
  }

  writeFixture(
    tempDir,
    'src/app/styles/_theme.scss',
    [
      "@use '@angular/material' as mat;",
      '',
      'html {',
      '  color-scheme: light dark;',
      '',
      '  @include mat.theme(',
      '    (',
      '      color: (',
      '        primary: mat.$azure-palette,',
      '        tertiary: mat.$blue-palette',
      '      ),',
      '      density: 0',
      '    )',
      '  );',
      '}',
      ''
    ].join('\n')
  );

  writeFixture(
    tempDir,
    'src/app/config/site.config.ts',
    [
      'export const SITE_CONFIG_VALUE = {',
      "  appId: 'test.example.com',",
      "  storagePrefix: 'app:',",
      "  titleKey: 'site.title',",
      "  descriptionKey: 'site.description',",
      "  defaultLanguage: 'en',",
      `  pwa: ${String(pwa)}`,
      '};',
      ''
    ].join('\n')
  );

  writeFixture(
    tempDir,
    'src/app/config/i18n/en.ts',
    [
      'export const EN_TRANSLATIONS = {',
      "  'site.title': 'Test App',",
      "  'site.description': 'Test description.'",
      '};',
      ''
    ].join('\n')
  );

  writeFixture(tempDir, 'src/app/app.config.ts', 'export const appConfig = { providers: [] };\n');

  writeFixture(
    tempDir,
    'src/index.html',
    [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <title>Test App</title>',
      '    <meta name="theme-color" content="#005cbb" media="(prefers-color-scheme: light)" />',
      '    <meta name="theme-color" content="#101418" media="(prefers-color-scheme: dark)" />',
      '    <script src="/appearance-init.js" nonce="__CSP_NONCE__"></script>',
      '    <!-- pwa:start -->',
      '    <!-- pwa:end -->',
      '  </head>',
      '  <body></body>',
      '</html>',
      ''
    ].join('\n')
  );

  return tempDir;
}

describe('set-theme-color helpers', () => {
  it('normalizes 3- and 6-digit hex colors with or without leading #', () => {
    assert.equal(normalizeHexColor('#1A73E8'), '#1a73e8');
    assert.equal(normalizeHexColor('1a73e8'), '#1a73e8');
    assert.equal(normalizeHexColor('#0Af'), '#00aaff');
    assert.equal(normalizeHexColor('not-a-color'), null);
  });

  it('parses built-in M3 palette names, hex colors, and none', () => {
    assert.deepEqual(parsePaletteInput('azure'), {
      kind: 'built-in',
      name: 'azure',
      scssRef: 'mat.$azure-palette'
    });
    assert.deepEqual(parsePaletteInput('mat.$spring-green-palette'), {
      kind: 'built-in',
      name: 'spring-green',
      scssRef: 'mat.$spring-green-palette'
    });
    assert.deepEqual(parsePaletteInput('#1a73e8'), {
      kind: 'hex',
      hex: '#1a73e8'
    });
    assert.deepEqual(parsePaletteInput('none', { allowNone: true }), {
      kind: 'none'
    });
    assert.throws(() => parsePaletteInput('none', { allowNone: false }));
    assert.throws(() => parsePaletteInput('invalid-palette'));
  });
});

describe('applyThemeColorToDir', () => {
  it('generates _theme-colors.scss and syncs _theme.scss, index.html, appearance-init, and PWA manifest for hex primary + tertiary', () => {
    const tempDir = createTempProject({ pwa: true });
    try {
      const result = applyThemeColorToDir(tempDir, {
        primary: '#1a73e8',
        tertiary: '#ff6d00'
      });

      assert.equal(result.primaryRef, 'theme-colors.$primary-palette');
      assert.equal(result.tertiaryRef, 'theme-colors.$tertiary-palette');
      assert.match(result.lightThemeColor ?? '', /^#[0-9a-f]{6}$/);
      assert.match(result.darkThemeColor ?? '', /^#[0-9a-f]{6}$/);

      const themeColorsScss = readFileSync(join(tempDir, 'src/app/styles/_theme-colors.scss'), 'utf8');
      assert.match(themeColorsScss, /primary: #1a73e8, tertiary: #ff6d00/);
      assert.match(themeColorsScss, /\$primary-palette: map\.merge/);
      assert.match(themeColorsScss, /\$tertiary-palette: map\.merge/);
      // Ensure Prettier-compatible formatting (no trailing commas before closing parens)
      assert.doesNotMatch(themeColorsScss, /,\n\s*\)/);

      const themeScss = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.match(themeScss, /@use '\.\/theme-colors' as theme-colors;/);
      assert.match(themeScss, /primary: theme-colors\.\$primary-palette,/);
      assert.match(themeScss, /tertiary: theme-colors\.\$tertiary-palette/);
      assert.match(
        themeScss,
        new RegExp(`surface: light-dark\\(${result.lightThemeColor}, ${result.darkThemeColor}\\)`)
      );
      assert.match(
        themeScss,
        new RegExp(`background: light-dark\\(${result.lightThemeColor}, ${result.darkThemeColor}\\)`)
      );

      const indexHtml = readFileSync(join(tempDir, 'src/index.html'), 'utf8');
      assert.match(
        indexHtml,
        new RegExp(
          `<meta name="theme-color" content="${result.lightThemeColor}" media="\\(prefers-color-scheme: light\\)"`
        )
      );
      assert.match(
        indexHtml,
        new RegExp(
          `<meta name="theme-color" content="${result.darkThemeColor}" media="\\(prefers-color-scheme: dark\\)"`
        )
      );

      const appearanceFiles = findAppearanceInitFiles(join(tempDir, 'public'));
      assert.equal(appearanceFiles.length, 1);
      const appearanceJs = readFileSync(join(tempDir, 'public', appearanceFiles[0]), 'utf8');
      assert.match(appearanceJs, new RegExp(result.lightThemeColor ?? ''));
      assert.match(appearanceJs, new RegExp(result.darkThemeColor ?? ''));

      const manifest = JSON.parse(readFileSync(join(tempDir, 'public/manifest.webmanifest'), 'utf8'));
      assert.equal(manifest.theme_color, result.lightThemeColor);
      assert.equal(manifest.background_color, result.lightThemeColor);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('switches to built-in palettes and cleans up unused _theme-colors.scss', () => {
    const tempDir = createTempProject();
    try {
      // First generate a custom hex theme
      applyThemeColorToDir(tempDir, { primary: '#00897b' });
      assert.equal(existsSync(join(tempDir, 'src/app/styles/_theme-colors.scss')), true);

      // Now switch to built-in primary + built-in tertiary
      const result = applyThemeColorToDir(tempDir, { primary: 'violet', tertiary: 'orange' });
      assert.equal(result.primaryRef, 'mat.$violet-palette');
      assert.equal(result.tertiaryRef, 'mat.$orange-palette');
      assert.equal(result.lightThemeColor, BUILT_IN_PALETTES.violet.light);
      assert.equal(result.darkThemeColor, BUILT_IN_PALETTES.violet.dark);
      assert.equal(existsSync(join(tempDir, 'src/app/styles/_theme-colors.scss')), false);
      assert.ok(result.removedFiles.includes('src/app/styles/_theme-colors.scss'));

      const themeScss = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.doesNotMatch(themeScss, /theme-colors/);
      assert.match(themeScss, /primary: mat\.\$violet-palette,/);
      assert.match(themeScss, /tertiary: mat\.\$orange-palette/);
      assert.match(
        themeScss,
        new RegExp(`surface: light-dark\\(${BUILT_IN_PALETTES.violet.light}, ${BUILT_IN_PALETTES.violet.dark}\\)`)
      );
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('auto-pairs built-in primary palettes with their harmonious M3 HCT +60° tertiary palette when tertiary is omitted', () => {
    const tempDir = createTempProject();
    try {
      const violetResult = applyThemeColorToDir(tempDir, { primary: 'violet' });
      assert.equal(violetResult.primaryRef, 'mat.$violet-palette');
      assert.equal(violetResult.tertiaryRef, 'mat.$rose-palette');
      assert.equal(existsSync(join(tempDir, 'src/app/styles/_theme-colors.scss')), false);

      const themeScss = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.match(themeScss, /primary: mat\.\$violet-palette,/);
      assert.match(themeScss, /tertiary: mat\.\$rose-palette/);

      const greenResult = applyThemeColorToDir(tempDir, { primary: 'green' });
      assert.equal(greenResult.primaryRef, 'mat.$green-palette');
      assert.equal(greenResult.tertiaryRef, 'mat.$cyan-palette');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('supports explicit --light-bg and --dark-bg overrides across _theme.scss and index.html', () => {
    const tempDir = createTempProject();
    try {
      const result = applyThemeColorToDir(tempDir, {
        lightBg: '#ffffff',
        darkBg: '#101418'
      });

      assert.equal(result.lightThemeColor, '#ffffff');
      assert.equal(result.darkThemeColor, '#101418');

      const themeScss = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.match(themeScss, /surface: light-dark\(#ffffff, #101418\)/);
      assert.match(themeScss, /background: light-dark\(#ffffff, #101418\)/);

      const indexHtml = readFileSync(join(tempDir, 'src/index.html'), 'utf8');
      assert.match(indexHtml, /<meta name="theme-color" content="#ffffff" media="\(prefers-color-scheme: light\)"/);
      assert.match(indexHtml, /<meta name="theme-color" content="#101418" media="\(prefers-color-scheme: dark\)"/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('supports updating only tertiary (hex or none) while preserving current primary', () => {
    const tempDir = createTempProject();
    try {
      // Update tertiary to hex while keeping built-in azure primary
      const hexTertiary = applyThemeColorToDir(tempDir, { tertiary: '#ff6d00' });
      assert.equal(hexTertiary.primaryRef, 'mat.$azure-palette');
      assert.equal(hexTertiary.tertiaryRef, 'theme-colors.$tertiary-palette');
      assert.equal(existsSync(join(tempDir, 'src/app/styles/_theme-colors.scss')), true);

      const themeScss1 = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.match(themeScss1, /@use '\.\/theme-colors' as theme-colors;/);
      assert.match(themeScss1, /primary: mat\.\$azure-palette,/);
      assert.match(themeScss1, /tertiary: theme-colors\.\$tertiary-palette/);

      const current = readCurrentThemePalettes(tempDir);
      assert.equal(current.primary?.kind, 'built-in');
      assert.equal(current.tertiary?.kind, 'hex');

      // Now omit tertiary with "none"
      const omitTertiary = applyThemeColorToDir(tempDir, { tertiary: 'none' });
      assert.equal(omitTertiary.primaryRef, 'mat.$azure-palette');
      assert.equal(omitTertiary.tertiaryRef, null);
      assert.equal(existsSync(join(tempDir, 'src/app/styles/_theme-colors.scss')), false);

      const themeScss2 = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.doesNotMatch(themeScss2, /tertiary:/);
      assert.match(themeScss2, /primary: mat\.\$azure-palette/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('does not write to disk in dry-run mode', () => {
    const tempDir = createTempProject();
    try {
      const beforeTheme = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      const result = applyThemeColorToDir(tempDir, { primary: '#1a73e8', dryRun: true });
      assert.ok(result.updatedFiles.includes('src/app/styles/_theme-colors.scss'));
      assert.ok(result.updatedFiles.includes('src/app/styles/_theme.scss'));
      assert.equal(existsSync(join(tempDir, 'src/app/styles/_theme-colors.scss')), false);
      assert.equal(readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8'), beforeTheme);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
