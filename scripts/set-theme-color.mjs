#!/usr/bin/env node
/**
 * Generates and applies Angular Material M3 primary/tertiary color palettes
 * from either a hex color (e.g. `#1a73e8`) or a built-in Angular Material M3
 * palette name (e.g. `azure`, `violet`, `orange`), and synchronizes:
 *   - `src/app/styles/_theme-colors.scss` (generated for custom hex palettes, removed if unused)
 *   - `src/app/styles/_theme.scss` (`mat.theme` palettes & `mat.theme-overrides` `surface`/`background` — single source of truth)
 *   - `src/index.html` & `public/appearance-init-<HASH>.js` (via `sync-appearance-init.mjs`)
 *   - `public/manifest.webmanifest` (when `pwa: true`, via `sync-pwa.mjs`)
 *
 * Usage:
 *   npm run theme:color
 *   npm run theme:color -- --primary "#1a73e8"
 *   npm run theme:color -- --primary "#1a73e8" --tertiary "#ff6d00"
 *   npm run theme:color -- --primary violet --tertiary orange
 *   npm run theme:color -- --primary azure --tertiary none
 *   npm run theme:color -- --tertiary "#ff6d00"
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { syncAppearanceInit } from './sync-appearance-init.mjs';
import { syncPwaFiles } from './sync-pwa.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(__dirname, '..');

/**
 * Official Angular Material M3 built-in palettes with their exact primary tone-40,
 * neutral tone-98 (`--mat-sys-surface` light background), neutral tone-6
 * (`--mat-sys-surface` dark background), and M3 HCT +60° default tertiary partner
 * from `@angular/material/core/theming/_palettes.scss`.
 */
export const BUILT_IN_PALETTES = Object.freeze({
  red: Object.freeze({ primary: '#c00100', light: '#fff8f6', dark: '#181211', defaultTertiary: 'yellow' }),
  green: Object.freeze({ primary: '#026e00', light: '#f9faf3', dark: '#121410', defaultTertiary: 'cyan' }),
  blue: Object.freeze({ primary: '#343dff', light: '#fcf8fd', dark: '#131316', defaultTertiary: 'magenta' }),
  yellow: Object.freeze({ primary: '#626200', light: '#fdf9f0', dark: '#14140f', defaultTertiary: 'spring-green' }),
  cyan: Object.freeze({ primary: '#006a6a', light: '#f7faf9', dark: '#101414', defaultTertiary: 'azure' }),
  magenta: Object.freeze({ primary: '#a900a9', light: '#fff7f9', dark: '#161215', defaultTertiary: 'red' }),
  orange: Object.freeze({ primary: '#964900', light: '#fff8f5', dark: '#181210', defaultTertiary: 'yellow' }),
  chartreuse: Object.freeze({ primary: '#326b00', light: '#fafaf2', dark: '#121410', defaultTertiary: 'cyan' }),
  'spring-green': Object.freeze({ primary: '#006d33', light: '#f9faf4', dark: '#111411', defaultTertiary: 'cyan' }),
  azure: Object.freeze({ primary: '#005cbb', light: '#faf9fd', dark: '#121316', defaultTertiary: 'magenta' }),
  violet: Object.freeze({ primary: '#7d00fa', light: '#fef8fc', dark: '#151316', defaultTertiary: 'rose' }),
  rose: Object.freeze({ primary: '#ba005c', light: '#fff8f8', dark: '#171213', defaultTertiary: 'orange' })
});

export const BUILT_IN_PALETTE_NAMES = Object.freeze(Object.keys(BUILT_IN_PALETTES));

const STANDARD_TONES = [0, 10, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 95, 98, 99, 100];
const NEUTRAL_TONES = [
  0, 10, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 95, 98, 99, 100, 4, 6, 12, 17, 22, 24, 87, 92, 94, 96
];

const HEX_COLOR_REGEX = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const BUILT_IN_INPUT_REGEX = /^(?:mat\.)?\$?([a-z]+(?:-[a-z]+)*?)(?:-palette)?$/;
const THEME_COLORS_IMPORT_LINE = "@use './theme-colors' as theme-colors;";

/** @type {((primaryColor: string, secondaryColor?: string, tertiaryColor?: string) => Record<string, { tone(t: number): number }>) | null} */
let cachedGetColorPalettes = null;

/**
 * Loads Angular Material's bundled M3 HCT tonal palette generator.
 * @returns {(primaryColor: string, secondaryColor?: string, tertiaryColor?: string) => Record<string, { tone(t: number): number }>}
 */
function loadGetColorPalettes() {
  if (cachedGetColorPalettes) {
    return cachedGetColorPalettes;
  }

  const req = createRequire(import.meta.url);
  const materialPkgPath = req.resolve('@angular/material/package.json');
  const schematicPath = join(dirname(materialPkgPath), 'schematics', 'ng-generate', 'theme-color', 'index_bundled.js');
  const mod = req(schematicPath);
  if (typeof mod?.getColorPalettes !== 'function') {
    throw new Error('Could not load getColorPalettes() from @angular/material theme-color schematic.');
  }
  cachedGetColorPalettes = mod.getColorPalettes;
  return cachedGetColorPalettes;
}

/**
 * Converts a 32-bit ARGB integer from Material Color Utilities into `#rrggbb`.
 * @param {number} argb
 * @returns {string}
 */
function argbToHex(argb) {
  return `#${(argb & 0xffffff).toString(16).padStart(6, '0').toLowerCase()}`;
}

/**
 * Normalizes a 3- or 6-digit hex color string into lowercase `#rrggbb`.
 * Returns `null` if invalid.
 * @param {string} raw
 * @returns {string | null}
 */
export function normalizeHexColor(raw) {
  const match = HEX_COLOR_REGEX.exec(raw.trim());
  if (!match?.[1]) {
    return null;
  }
  const digits = match[1].toLowerCase();
  if (digits.length === 3) {
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`;
  }
  return `#${digits}`;
}

/**
 * Parses a palette input string (built-in palette name, hex color, or optional `none`).
 * @param {string} raw
 * @param {{ allowNone?: boolean }} [options]
 * @returns {
 *   | { kind: 'built-in'; name: keyof typeof BUILT_IN_PALETTES; scssRef: string }
 *   | { kind: 'hex'; hex: string }
 *   | { kind: 'none' }
 * }
 */
export function parsePaletteInput(raw, options = {}) {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Color palette value must not be empty.');
  }

  const lowered = trimmed.toLowerCase();
  if (options.allowNone && (lowered === 'none' || lowered === 'omit' || lowered === 'off')) {
    return { kind: 'none' };
  }

  // Check built-in palette names first (e.g. `azure`, `mat.$azure-palette`, `spring-green`)
  const builtInMatch = BUILT_IN_INPUT_REGEX.exec(lowered);
  if (builtInMatch?.[1] && Object.prototype.hasOwnProperty.call(BUILT_IN_PALETTES, builtInMatch[1])) {
    const name = /** @type {keyof typeof BUILT_IN_PALETTES} */ (builtInMatch[1]);
    return {
      kind: 'built-in',
      name,
      scssRef: `mat.$${name}-palette`
    };
  }

  const hex = normalizeHexColor(trimmed);
  if (hex) {
    return { kind: 'hex', hex };
  }

  const extra = options.allowNone ? ', or "none"' : '';
  throw new Error(
    `Invalid color palette "${raw}". Provide a hex color (e.g. "#1a73e8"), a built-in M3 palette (${BUILT_IN_PALETTE_NAMES.join(', ')})${extra}.`
  );
}

/**
 * Formats a single tonal palette map block without trailing commas (Prettier-compatible).
 * @param {string} name
 * @param {{ tone(t: number): number }} palette
 * @param {number[]} tones
 * @returns {string}
 */
function formatToneMap(name, palette, tones) {
  const entries = tones.map((tone, index) => {
    const suffix = index === tones.length - 1 ? '' : ',';
    return `    ${tone}: ${argbToHex(palette.tone(tone))}${suffix}`;
  });
  return `  ${name}: (\n${entries.join('\n')}\n  )`;
}

/**
 * Generates Prettier-compliant `src/app/styles/_theme-colors.scss` content using
 * Angular Material's official M3 HCT tonal palette generator.
 *
 * @param {{ primaryHex: string; tertiaryHex?: string; primaryLabel: string; tertiaryLabel: string }} params
 * @returns {{
 *   scss: string;
 *   lightThemeColor: string;
 *   darkThemeColor: string;
 * }}
 */
export function generateThemeColorsScss({ primaryHex, tertiaryHex, primaryLabel, tertiaryLabel }) {
  const getColorPalettes = loadGetColorPalettes();
  const palettes = getColorPalettes(primaryHex, undefined, tertiaryHex);

  const lightThemeColor = argbToHex(palettes.neutral.tone(98));
  const darkThemeColor = argbToHex(palettes.neutral.tone(6));

  const sections = [
    formatToneMap('primary', palettes.primary, STANDARD_TONES),
    formatToneMap('secondary', palettes.secondary, STANDARD_TONES),
    formatToneMap('tertiary', palettes.tertiary, STANDARD_TONES),
    formatToneMap('neutral', palettes.neutral, NEUTRAL_TONES),
    formatToneMap('neutral-variant', palettes.neutralVariant, STANDARD_TONES),
    formatToneMap('error', palettes.error, STANDARD_TONES)
  ];

  const scss =
    `// Generated by scripts/set-theme-color.mjs (primary: ${primaryLabel}, tertiary: ${tertiaryLabel}).\n` +
    '// Re-run `npm run theme:color` to regenerate.\n\n' +
    "@use 'sass:map';\n\n" +
    '$_palettes: (\n' +
    `${sections.join(',\n')}\n` +
    ');\n\n' +
    '$_rest: (\n' +
    '  secondary: map.get($_palettes, secondary),\n' +
    '  neutral: map.get($_palettes, neutral),\n' +
    '  neutral-variant: map.get($_palettes, neutral-variant),\n' +
    '  error: map.get($_palettes, error)\n' +
    ');\n\n' +
    '$primary-palette: map.merge(map.get($_palettes, primary), $_rest);\n' +
    '$tertiary-palette: map.merge(map.get($_palettes, tertiary), $_rest);\n';

  return { scss, lightThemeColor, darkThemeColor };
}

/**
 * Inspects current primary/tertiary configuration from `_theme.scss` and `_theme-colors.scss`.
 * @param {string} rootDir
 * @returns {{
 *   primary: { kind: 'built-in'; name: keyof typeof BUILT_IN_PALETTES; scssRef: string } | { kind: 'hex'; hex: string } | null;
 *   tertiary: { kind: 'built-in'; name: keyof typeof BUILT_IN_PALETTES; scssRef: string } | { kind: 'hex'; hex: string } | { kind: 'none' } | null;
 * }}
 */
export function readCurrentThemePalettes(rootDir) {
  const themeScssPath = join(rootDir, 'src', 'app', 'styles', '_theme.scss');
  const themeColorsScssPath = join(rootDir, 'src', 'app', 'styles', '_theme-colors.scss');

  if (!existsSync(themeScssPath)) {
    return { primary: null, tertiary: null };
  }

  const themeScss = readFileSync(themeScssPath, 'utf8');
  const colorBlockMatch = /color\s*:\s*\(([\s\S]*?)\)/.exec(themeScss);
  const colorBlock = colorBlockMatch?.[1] ?? '';

  const themeColorsScss = existsSync(themeColorsScssPath) ? readFileSync(themeColorsScssPath, 'utf8') : '';
  const metaMatch = /primary:\s*([^,\s)]+),\s*tertiary:\s*([^,\s)]+)/.exec(themeColorsScss);
  const metaPrimaryHex = metaMatch?.[1] ? normalizeHexColor(metaMatch[1]) : null;
  const metaTertiaryHex = metaMatch?.[2] ? normalizeHexColor(metaMatch[2]) : null;

  const primaryRef = /\bprimary\s*:\s*([^,\s)]+)/.exec(colorBlock)?.[1] ?? null;
  const tertiaryRef = /\btertiary\s*:\s*([^,\s)]+)/.exec(colorBlock)?.[1] ?? null;

  let primary = null;
  if (primaryRef) {
    if (primaryRef.startsWith('theme-colors.')) {
      const tone40Hex =
        metaPrimaryHex ??
        /primary\s*:\s*\([\s\S]*?\b40\s*:\s*(#[0-9a-fA-F]{6})/.exec(themeColorsScss)?.[1]?.toLowerCase() ??
        null;
      if (tone40Hex) {
        primary = { kind: /** @type {const} */ ('hex'), hex: tone40Hex };
      }
    } else {
      try {
        const parsed = parsePaletteInput(primaryRef);
        if (parsed.kind === 'built-in') {
          primary = parsed;
        }
      } catch {
        primary = null;
      }
    }
  }

  let tertiary = null;
  if (!tertiaryRef) {
    tertiary = { kind: /** @type {const} */ ('none') };
  } else if (tertiaryRef.startsWith('theme-colors.')) {
    const tone40Hex =
      metaTertiaryHex ??
      /tertiary\s*:\s*\([\s\S]*?\b40\s*:\s*(#[0-9a-fA-F]{6})/.exec(themeColorsScss)?.[1]?.toLowerCase() ??
      null;
    if (tone40Hex) {
      tertiary = { kind: /** @type {const} */ ('hex'), hex: tone40Hex };
    }
  } else {
    try {
      const parsed = parsePaletteInput(tertiaryRef);
      if (parsed.kind === 'built-in') {
        tertiary = parsed;
      }
    } catch {
      tertiary = null;
    }
  }

  const surfaceMatch = /\bsurface\s*:\s*light-dark\(\s*(#[0-9a-fA-F]{3,6})\s*,\s*(#[0-9a-fA-F]{3,6})\s*\)/.exec(
    themeScss
  );
  const lightSurface = surfaceMatch?.[1] ? normalizeHexColor(surfaceMatch[1]) : null;
  const darkSurface = surfaceMatch?.[2] ? normalizeHexColor(surfaceMatch[2]) : null;

  return { primary, tertiary, lightSurface, darkSurface };
}

/**
 * Updates `src/app/styles/_theme.scss` with the resolved primary/tertiary SCSS references
 * and optional light/dark surface/background overrides (`mat.theme-overrides`).
 * @param {string} source
 * @param {{
 *   primaryRef: string;
 *   tertiaryRef: string | null;
 *   needsThemeColorsImport: boolean;
 *   lightSurface?: string | null;
 *   darkSurface?: string | null;
 * }} params
 * @returns {string}
 */
export function updateThemeScssContent(
  source,
  { primaryRef, tertiaryRef, needsThemeColorsImport, lightSurface = null, darkSurface = null }
) {
  let next = source;

  const hasImport = /^\s*@use\s+['"]\.\/theme-colors['"]\s+as\s+theme-colors;\s*$/m.test(next);
  if (needsThemeColorsImport && !hasImport) {
    if (/@use\s+['"]@angular\/material['"]\s+as\s+mat;/.test(next)) {
      next = next.replace(/(@use\s+['"]@angular\/material['"]\s+as\s+mat;)/, `$1\n${THEME_COLORS_IMPORT_LINE}`);
    } else {
      next = `${THEME_COLORS_IMPORT_LINE}\n${next}`;
    }
  } else if (!needsThemeColorsImport && hasImport) {
    next = next.replace(/^[ \t]*@use\s+['"]\.\/theme-colors['"]\s+as\s+theme-colors;\r?\n/m, '');
  }

  const colorBlockRegex = /([ \t]*)color\s*:\s*\([\s\S]*?\n[ \t]*\)/;
  const match = colorBlockRegex.exec(next);
  if (!match) {
    throw new Error('Could not locate `color: (...)` block inside `src/app/styles/_theme.scss`.');
  }

  const indent = match[1] ?? '      ';
  const entryIndent = `${indent}  `;
  const lines = [`${indent}color: (`];
  if (tertiaryRef) {
    lines.push(`${entryIndent}primary: ${primaryRef},`);
    lines.push(`${entryIndent}tertiary: ${tertiaryRef}`);
  } else {
    lines.push(`${entryIndent}primary: ${primaryRef}`);
  }
  lines.push(`${indent})`);

  next = next.replace(colorBlockRegex, lines.join('\n'));

  if (lightSurface && darkSurface) {
    const lightDarkExpr = `light-dark(${lightSurface}, ${darkSurface})`;
    const overridesRegex = /@include\s+mat\.theme-overrides\s*\([\s\S]*?\);/;
    if (overridesRegex.test(next)) {
      next = next.replace(overridesRegex, (block) =>
        block
          .replace(/(\bsurface\s*:\s*)light-dark\([^)]*\)/, `$1${lightDarkExpr}`)
          .replace(/(\bbackground\s*:\s*)light-dark\([^)]*\)/, `$1${lightDarkExpr}`)
      );
    } else {
      const matThemeCloseRegex = /([ \t]*@include\s+mat\.theme\s*\([\s\S]*?\n[ \t]*\);)/;
      const overridesBlock =
        '\n\n  // Explicit light & dark surface/background overrides (single source of truth for theme-color & PWA)\n' +
        '  @include mat.theme-overrides(\n' +
        '    (\n' +
        `      surface: ${lightDarkExpr},\n` +
        `      background: ${lightDarkExpr}\n` +
        '    )\n' +
        '  );';
      if (matThemeCloseRegex.test(next)) {
        next = next.replace(matThemeCloseRegex, `$1${overridesBlock}`);
      }
    }
  }

  return next;
}

/**
 * Applies primary, tertiary, and/or light/dark background theme color updates across the project.
 *
 * @param {string} [rootDir]
 * @param {{
 *   primary?: string;
 *   tertiary?: string;
 *   lightBg?: string;
 *   darkBg?: string;
 *   dryRun?: boolean;
 *   skipSync?: boolean;
 * }} options
 * @returns {{
 *   primaryRef: string;
 *   tertiaryRef: string | null;
 *   lightThemeColor: string | null;
 *   darkThemeColor: string | null;
 *   updatedFiles: string[];
 *   removedFiles: string[];
 * }}
 */
export function applyThemeColorToDir(rootDir = DEFAULT_ROOT, options = {}) {
  const { dryRun = false, skipSync = false } = options;

  if (!options.primary && !options.tertiary && !options.lightBg && !options.darkBg) {
    throw new Error('Specify at least one of --primary, --tertiary, --light-bg, or --dark-bg.');
  }

  const explicitLightBg = options.lightBg ? normalizeHexColor(options.lightBg) : null;
  if (options.lightBg && !explicitLightBg) {
    throw new Error(`Invalid --light-bg hex color "${options.lightBg}". Expected 3- or 6-digit hex (e.g. "#ffffff").`);
  }

  const explicitDarkBg = options.darkBg ? normalizeHexColor(options.darkBg) : null;
  if (options.darkBg && !explicitDarkBg) {
    throw new Error(`Invalid --dark-bg hex color "${options.darkBg}". Expected 3- or 6-digit hex (e.g. "#121316").`);
  }

  const current = readCurrentThemePalettes(rootDir);

  let resolvedPrimary;
  if (options.primary) {
    const parsed = parsePaletteInput(options.primary, { allowNone: false });
    if (parsed.kind === 'none') {
      throw new Error('Primary color cannot be "none".');
    }
    resolvedPrimary = parsed;
  } else {
    resolvedPrimary = current.primary ?? {
      kind: /** @type {const} */ ('built-in'),
      name: /** @type {const} */ ('azure'),
      scssRef: 'mat.$azure-palette'
    };
  }

  let resolvedTertiary;
  if (options.tertiary !== undefined) {
    resolvedTertiary = parsePaletteInput(options.tertiary, { allowNone: true });
  } else if (options.primary) {
    // When setting a new primary without specifying tertiary:
    // - Hex primary -> use Material's auto-harmonized HCT +60° $tertiary-palette from _theme-colors.scss
    // - Built-in primary -> pair with the closest M3 HCT +60° built-in tertiary palette
    if (resolvedPrimary.kind === 'hex') {
      resolvedTertiary = { kind: /** @type {const} */ ('auto-hex') };
    } else {
      const pairedName = BUILT_IN_PALETTES[resolvedPrimary.name].defaultTertiary;
      resolvedTertiary = {
        kind: /** @type {const} */ ('built-in'),
        name: pairedName,
        scssRef: `mat.$${pairedName}-palette`
      };
    }
  } else {
    resolvedTertiary = current.tertiary ?? { kind: /** @type {const} */ ('none') };
  }

  const needsCustomFile =
    resolvedPrimary.kind === 'hex' || resolvedTertiary.kind === 'hex' || resolvedTertiary.kind === 'auto-hex';

  const primaryRef = resolvedPrimary.kind === 'hex' ? 'theme-colors.$primary-palette' : resolvedPrimary.scssRef;
  let tertiaryRef = null;
  if (resolvedTertiary.kind === 'hex' || resolvedTertiary.kind === 'auto-hex') {
    tertiaryRef = 'theme-colors.$tertiary-palette';
  } else if (resolvedTertiary.kind === 'built-in') {
    tertiaryRef = resolvedTertiary.scssRef;
  }

  /** @type {string[]} */
  const updatedFiles = [];
  /** @type {string[]} */
  const removedFiles = [];

  let lightThemeColor = null;
  let darkThemeColor = null;

  const themeColorsPath = join(rootDir, 'src', 'app', 'styles', '_theme-colors.scss');

  if (needsCustomFile) {
    const seedPrimaryHex =
      resolvedPrimary.kind === 'hex' ? resolvedPrimary.hex : BUILT_IN_PALETTES[resolvedPrimary.name].primary;
    const seedTertiaryHex = resolvedTertiary.kind === 'hex' ? resolvedTertiary.hex : undefined;
    const primaryLabel = resolvedPrimary.kind === 'hex' ? resolvedPrimary.hex : resolvedPrimary.name;
    const tertiaryLabel =
      resolvedTertiary.kind === 'hex'
        ? resolvedTertiary.hex
        : resolvedTertiary.kind === 'auto-hex'
          ? 'auto'
          : resolvedTertiary.kind === 'built-in'
            ? resolvedTertiary.name
            : 'none';

    const generated = generateThemeColorsScss({
      primaryHex: seedPrimaryHex,
      tertiaryHex: seedTertiaryHex,
      primaryLabel,
      tertiaryLabel
    });

    if (options.primary) {
      if (resolvedPrimary.kind === 'hex') {
        lightThemeColor = generated.lightThemeColor;
        darkThemeColor = generated.darkThemeColor;
      } else {
        lightThemeColor = BUILT_IN_PALETTES[resolvedPrimary.name].light;
        darkThemeColor = BUILT_IN_PALETTES[resolvedPrimary.name].dark;
      }
    }

    const existing = existsSync(themeColorsPath) ? readFileSync(themeColorsPath, 'utf8') : null;
    if (existing !== generated.scss) {
      if (!dryRun) {
        mkdirSync(dirname(themeColorsPath), { recursive: true });
        writeFileSync(themeColorsPath, generated.scss, 'utf8');
      }
      updatedFiles.push('src/app/styles/_theme-colors.scss');
    }
  } else {
    if (options.primary && resolvedPrimary.kind === 'built-in') {
      lightThemeColor = BUILT_IN_PALETTES[resolvedPrimary.name].light;
      darkThemeColor = BUILT_IN_PALETTES[resolvedPrimary.name].dark;
    }

    if (existsSync(themeColorsPath)) {
      if (!dryRun) {
        rmSync(themeColorsPath, { force: true });
      }
      removedFiles.push('src/app/styles/_theme-colors.scss');
    }
  }

  // Apply explicit --light-bg / --dark-bg overrides (preserving current surface for the unspecified side)
  if (explicitLightBg) {
    lightThemeColor = explicitLightBg;
  } else if (explicitDarkBg && !lightThemeColor) {
    lightThemeColor =
      current.lightSurface ??
      (resolvedPrimary.kind === 'built-in' ? BUILT_IN_PALETTES[resolvedPrimary.name].light : '#ffffff');
  }
  if (explicitDarkBg) {
    darkThemeColor = explicitDarkBg;
  } else if (explicitLightBg && !darkThemeColor) {
    darkThemeColor =
      current.darkSurface ??
      (resolvedPrimary.kind === 'built-in' ? BUILT_IN_PALETTES[resolvedPrimary.name].dark : '#121316');
  }

  // Update src/app/styles/_theme.scss
  const themeScssPath = join(rootDir, 'src', 'app', 'styles', '_theme.scss');
  if (!existsSync(themeScssPath)) {
    throw new Error(`Could not find ${themeScssPath}.`);
  }
  const beforeThemeScss = readFileSync(themeScssPath, 'utf8');
  const afterThemeScss = updateThemeScssContent(beforeThemeScss, {
    primaryRef,
    tertiaryRef,
    needsThemeColorsImport: needsCustomFile,
    lightSurface: lightThemeColor,
    darkSurface: darkThemeColor
  });
  if (afterThemeScss !== beforeThemeScss) {
    if (!dryRun) {
      writeFileSync(themeScssPath, afterThemeScss, 'utf8');
    }
    updatedFiles.push('src/app/styles/_theme.scss');
  }

  // Sync derived theme-color files from _theme.scss: src/index.html, public/appearance-init-<HASH>.js, public/manifest.webmanifest
  if (!skipSync && (lightThemeColor || darkThemeColor)) {
    const appearanceResult = syncAppearanceInit(rootDir, { dryRun });
    if (appearanceResult.wroteScript || appearanceResult.removedFiles.length > 0) {
      updatedFiles.push(`public/${appearanceResult.fileName}`);
    }
    if (appearanceResult.updatedIndexHtml) {
      updatedFiles.push('src/index.html');
    }

    const pwaResult = syncPwaFiles(rootDir, { dryRun });
    if (pwaResult.updatedManifest) {
      updatedFiles.push('public/manifest.webmanifest');
    }
    if (pwaResult.updatedIndexHtml && !updatedFiles.includes('src/index.html')) {
      updatedFiles.push('src/index.html');
    }
  }

  return {
    primaryRef,
    tertiaryRef,
    lightThemeColor,
    darkThemeColor,
    updatedFiles,
    removedFiles
  };
}

function printHelp() {
  process.stdout.write(`Usage: npm run theme:color -- [options]

Generate and apply Angular Material M3 primary and/or tertiary color palettes
from a hex color or built-in M3 palette name, and sync theme colors from
_theme.scss across index.html, appearance-init, and PWA manifest.

Built-in M3 palettes:
  ${BUILT_IN_PALETTE_NAMES.join(', ')}

Options:
  --primary <hex|palette>         Primary hex color (e.g. "#1a73e8") or built-in palette (e.g. "azure")
  --tertiary <hex|palette|none>   Tertiary hex color, built-in palette, or "none" (omit for auto M3 HCT +60° pairing)
  --light-bg <hex>                Optional light mode surface/background hex override (default: neutral tone 98)
  --dark-bg <hex>                 Optional dark mode surface/background hex override (default: neutral tone 6)
  --dry-run                       Preview files that would change without modifying disk
  -h, --help                      Show this help message
`);
}

async function runCli() {
  const { values } = parseArgs({
    options: {
      primary: { type: 'string' },
      tertiary: { type: 'string' },
      'light-bg': { type: 'string' },
      'dark-bg': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false }
    }
  });

  if (values.help) {
    printHelp();
    return;
  }

  let primary = values.primary?.trim() || undefined;
  let tertiary = values.tertiary?.trim() || undefined;
  const lightBg = values['light-bg']?.trim() || undefined;
  const darkBg = values['dark-bg']?.trim() || undefined;
  const dryRun = Boolean(values['dry-run']);

  if (!primary && !tertiary && !lightBg && !darkBg) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      process.stdout.write(`Built-in M3 palettes: ${BUILT_IN_PALETTE_NAMES.join(', ')}\n`);
      const primaryAnswer = (
        await rl.question('Primary color (hex e.g. #1a73e8 or M3 palette e.g. azure, enter to keep current): ')
      ).trim();
      const tertiaryAnswer = (
        await rl.question('Tertiary color (hex, M3 palette, "none", or enter for auto/keep): ')
      ).trim();

      primary = primaryAnswer || undefined;
      tertiary = tertiaryAnswer || undefined;
    } finally {
      rl.close();
    }

    if (!primary && !tertiary) {
      process.stdout.write('[theme:color] No changes requested.\n');
      return;
    }
  }

  const result = applyThemeColorToDir(DEFAULT_ROOT, {
    primary,
    tertiary,
    lightBg,
    darkBg,
    dryRun
  });

  const mode = dryRun ? ' (dry-run)' : '';
  process.stdout.write(`[theme:color] Applied theme${mode}:\n`);
  process.stdout.write(`  primary:  ${result.primaryRef}\n`);
  process.stdout.write(`  tertiary: ${result.tertiaryRef ?? '(omitted — derived from primary)'}\n`);
  if (result.lightThemeColor || result.darkThemeColor) {
    process.stdout.write(
      `  themeColors: light=${result.lightThemeColor ?? 'unchanged'}, dark=${result.darkThemeColor ?? 'unchanged'}\n`
    );
  }
  for (const file of result.updatedFiles) {
    process.stdout.write(`  updated: ${file}\n`);
  }
  for (const file of result.removedFiles) {
    process.stdout.write(`  removed: ${file}\n`);
  }
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  runCli().catch((error) => {
    process.stderr.write(`[theme:color] ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  });
}
