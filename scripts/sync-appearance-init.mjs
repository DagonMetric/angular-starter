#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(__dirname, '..');

export const APPEARANCE_INIT_FILE_PATTERN = /^appearance-init(?:-[0-9A-Za-z_-]{8})?\.js$/;
const LEGACY_SCRIPT_TAG_PATTERN =
  /([ \t]*)<script\s+src="\/appearance-init(?:-[0-9A-Za-z_-]{8})?\.js"([^>]*)><\/script>/;
const INLINE_BLOCK_PATTERN = /([ \t]*)<!--\s*appearance-init:start\s*-->[\s\S]*?<!--\s*appearance-init:end\s*-->/;
const LIGHT_THEME_COLOR_META_PATTERN =
  /(<meta\s+name="theme-color"\s+content=")([^"]*)("\s+media="\(prefers-color-scheme:\s*light\)"\s*\/?>)/;
const DARK_THEME_COLOR_META_PATTERN =
  /(<meta\s+name="theme-color"\s+content=")([^"]*)("\s+media="\(prefers-color-scheme:\s*dark\)"\s*\/?>)/;

const BUILT_IN_SURFACE_COLORS = Object.freeze({
  red: Object.freeze({ light: '#fff8f6', dark: '#181211' }),
  green: Object.freeze({ light: '#f9faf3', dark: '#121410' }),
  blue: Object.freeze({ light: '#fcf8fd', dark: '#131316' }),
  yellow: Object.freeze({ light: '#fdf9f0', dark: '#14140f' }),
  cyan: Object.freeze({ light: '#f7faf9', dark: '#101414' }),
  magenta: Object.freeze({ light: '#fff7f9', dark: '#161215' }),
  orange: Object.freeze({ light: '#fff8f5', dark: '#181210' }),
  chartreuse: Object.freeze({ light: '#fafaf2', dark: '#121410' }),
  'spring-green': Object.freeze({ light: '#f9faf4', dark: '#111411' }),
  azure: Object.freeze({ light: '#faf9fd', dark: '#121316' }),
  violet: Object.freeze({ light: '#fef8fc', dark: '#151316' }),
  rose: Object.freeze({ light: '#fff8f8', dark: '#171213' })
});

/**
 * Normalizes a 3- or 6-digit hex color string into lowercase `#rrggbb`.
 * @param {string} raw
 * @returns {string | null}
 */
function normalizeHex(raw) {
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(raw.trim());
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
 * Reads light/dark surface and background theme colors from `src/app/styles/_theme.scss`
 * (the single source of truth). Reads `mat.theme-overrides` `surface`/`background`
 * `light-dark(<light>, <dark>)` first, falling back to the primary palette's neutral
 * tone 98 (light) and tone 6 (dark) from `_theme-colors.scss` or built-in M3 palettes.
 *
 * @param {string} [rootDir]
 * @returns {{ light: string; dark: string; background: string } | null}
 */
export function readThemeColorsFromScss(rootDir = DEFAULT_ROOT) {
  const themeScssPath = join(rootDir, 'src', 'app', 'styles', '_theme.scss');
  if (!existsSync(themeScssPath)) {
    return null;
  }

  const cleanScss = stripTsComments(readFileSync(themeScssPath, 'utf8'));

  const surfaceMatch = /\bsurface\s*:\s*light-dark\(\s*(#[0-9a-fA-F]{3,6})\s*,\s*(#[0-9a-fA-F]{3,6})\s*\)/.exec(
    cleanScss
  );
  const bgMatch = /\bbackground\s*:\s*light-dark\(\s*(#[0-9a-fA-F]{3,6})\s*,\s*(#[0-9a-fA-F]{3,6})\s*\)/.exec(
    cleanScss
  );

  const surfaceLight = surfaceMatch?.[1] ? normalizeHex(surfaceMatch[1]) : null;
  const surfaceDark = surfaceMatch?.[2] ? normalizeHex(surfaceMatch[2]) : null;
  const bgLight = bgMatch?.[1] ? normalizeHex(bgMatch[1]) : null;
  const bgDark = bgMatch?.[2] ? normalizeHex(bgMatch[2]) : null;

  if ((surfaceLight || bgLight) && (surfaceDark || bgDark)) {
    const light = /** @type {string} */ (surfaceLight ?? bgLight);
    const dark = /** @type {string} */ (surfaceDark ?? bgDark);
    return {
      light,
      dark,
      background: bgLight ?? light
    };
  }

  // Fallback: derive neutral tone 98 / 6 from _theme-colors.scss or built-in mat.$*-palette
  const colorBlock = /color\s*:\s*\(([\s\S]*?)\)/.exec(cleanScss)?.[1] ?? '';
  const primaryRef = /\bprimary\s*:\s*([^,\s)]+)/.exec(colorBlock)?.[1] ?? '';

  if (primaryRef.startsWith('theme-colors.')) {
    const themeColorsPath = join(rootDir, 'src', 'app', 'styles', '_theme-colors.scss');
    if (existsSync(themeColorsPath)) {
      const colorsScss = readFileSync(themeColorsPath, 'utf8');
      const neutralBlock = /\bneutral\s*:\s*\(([\s\S]*?)\)/.exec(colorsScss)?.[1] ?? '';
      const n98 = /\b98\s*:\s*(#[0-9a-fA-F]{6})/.exec(neutralBlock)?.[1]?.toLowerCase() ?? null;
      const n6 = /\b6\s*:\s*(#[0-9a-fA-F]{6})/.exec(neutralBlock)?.[1]?.toLowerCase() ?? null;
      if (n98 && n6) {
        return { light: n98, dark: n6, background: n98 };
      }
    }
  } else {
    const builtInMatch = /^mat\.\$([a-z-]+)-palette$/.exec(primaryRef);
    const paletteName = builtInMatch?.[1];
    if (paletteName && Object.prototype.hasOwnProperty.call(BUILT_IN_SURFACE_COLORS, paletteName)) {
      const pair = BUILT_IN_SURFACE_COLORS[/** @type {keyof typeof BUILT_IN_SURFACE_COLORS} */ (paletteName)];
      return { light: pair.light, dark: pair.dark, background: pair.light };
    }
  }

  return null;
}

/**
 * Strips single-line and multi-line comments from TypeScript source while
 * preserving string literals so commented-out provider examples are ignored.
 * @param {string} source
 * @returns {string}
 */
function stripTsComments(source) {
  return source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) =>
    m.startsWith('//') || m.startsWith('/*') ? '' : m
  );
}

/**
 * Escapes a string for safe embedding inside a single-quoted JS string literal.
 * @param {string} value
 * @returns {string}
 */
function toSingleQuotedJs(value) {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * Extracts a string array constant like `export const COLOR_MODES: ... = ['light', 'dark', 'system'];`.
 * @param {string} source
 * @param {string} constName
 * @returns {string[]}
 */
function extractStringArrayConst(source, constName) {
  const regex = new RegExp(`export\\s+const\\s+${constName}\\b[^=]*=\\s*\\[([\\s\\S]*?)\\]`);
  const match = regex.exec(source);
  if (!match?.[1]) {
    throw new Error(`Could not extract string array constant "${constName}".`);
  }

  const values = [];
  for (const itemMatch of match[1].matchAll(/['"]([^'"]+)['"]/g)) {
    values.push(itemMatch[1]);
  }
  if (values.length === 0) {
    throw new Error(`Constant "${constName}" did not contain any string literals.`);
  }
  return values;
}

/**
 * Extracts a string constant like `export const COLOR_MODE_QUERY_PARAM = 'color-mode';`.
 * @param {string} source
 * @param {string} constName
 * @returns {string}
 */
function extractStringConst(source, constName) {
  const regex = new RegExp(`export\\s+const\\s+${constName}\\s*=\\s*['"]([^'"]+)['"]`);
  const match = regex.exec(source);
  if (!match?.[1]) {
    throw new Error(`Could not extract string constant "${constName}".`);
  }
  return match[1];
}

/**
 * Extracts the default storage suffix from a service expression like:
 * `` `${this.appCoreConfig.storagePrefix}color-mode` ``
 * @param {string} source
 * @param {string} fallback
 * @returns {string}
 */
function extractDefaultStorageSuffix(source, fallback) {
  const match = /\$\{this\.(?:appCoreConfig|siteConfig)\.storagePrefix\}([^`]+)`/.exec(source);
  return match?.[1]?.trim() || fallback;
}

/**
 * Extracts a `themeColors: { light: '...', dark: '...', background?: '...' }` object literal.
 * @param {string} source
 * @returns {{ light?: string; dark?: string; background?: string } | null}
 */
function extractThemeColors(source) {
  const match = /\bthemeColors\s*:\s*\{([\s\S]*?)\}/.exec(source);
  if (!match?.[1]) {
    return null;
  }

  const body = match[1];
  /** @type {{ light?: string; dark?: string; background?: string }} */
  const colors = {};

  const lightMatch = /\blight\s*:\s*['"]([^'"]+)['"]/.exec(body);
  if (lightMatch?.[1]?.trim()) {
    colors.light = lightMatch[1].trim();
  }

  const darkMatch = /\bdark\s*:\s*['"]([^'"]+)['"]/.exec(body);
  if (darkMatch?.[1]?.trim()) {
    colors.dark = darkMatch[1].trim();
  }

  const bgMatch = /\bbackground\s*:\s*['"]([^'"]+)['"]/.exec(body);
  if (bgMatch?.[1]?.trim()) {
    colors.background = bgMatch[1].trim();
  }

  return Object.keys(colors).length > 0 ? colors : null;
}

/**
 * Extracts optional config overrides from a provider call in `app.config.ts`,
 * e.g. `provideColorModeConfig({ storageKey: '...', queryParam: '...', syncColorSchemeMeta: false, themeColors: { light: '...', dark: '...' } })`.
 * @param {string} cleanAppConfig
 * @param {string} providerFnName
 * @returns {{ storageKey?: string; queryParam?: string; syncColorSchemeMeta?: boolean; themeColors?: { light?: string; dark?: string } }}
 */
function extractProviderConfigOverrides(cleanAppConfig, providerFnName) {
  const regex = new RegExp(`${providerFnName}\\s*\\(\\s*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}\\s*\\)`);
  const match = regex.exec(cleanAppConfig);
  if (!match?.[1]) {
    return {};
  }

  const body = match[1];
  /** @type {{ storageKey?: string; queryParam?: string; syncColorSchemeMeta?: boolean; themeColors?: { light?: string; dark?: string } }} */
  const overrides = {};

  const storageKeyMatch = /\bstorageKey\s*:\s*['"]([^'"]+)['"]/.exec(body);
  if (storageKeyMatch?.[1]?.trim()) {
    overrides.storageKey = storageKeyMatch[1].trim();
  }

  const queryParamMatch = /\bqueryParam\s*:\s*['"]([^'"]+)['"]/.exec(body);
  if (queryParamMatch?.[1]?.trim()) {
    overrides.queryParam = queryParamMatch[1].trim();
  }

  const syncMetaMatch = /\bsyncColorSchemeMeta\s*:\s*(true|false)\b/.exec(body);
  if (syncMetaMatch?.[1]) {
    overrides.syncColorSchemeMeta = syncMetaMatch[1] === 'true';
  }

  const themeColors = extractThemeColors(body);
  if (themeColors?.light || themeColors?.dark) {
    overrides.themeColors = {
      ...(themeColors.light ? { light: themeColors.light } : {}),
      ...(themeColors.dark ? { dark: themeColors.dark } : {})
    };
  }

  return overrides;
}

/**
 * Reads appearance configuration from the TypeScript sources of truth under `rootDir`.
 * @param {string} rootDir
 * @param {{ storagePrefixOverride?: string }} [options]
 */
export function readAppearanceConfig(rootDir = DEFAULT_ROOT, options = {}) {
  const appCoreConfigPath = join(rootDir, 'src', 'app', 'config', 'app-core.config.ts');
  const colorModeModelsPath = join(rootDir, 'src', 'app', 'core', 'services', 'color-mode', 'color-mode.models.ts');
  const colorModeServicePath = join(rootDir, 'src', 'app', 'core', 'services', 'color-mode', 'color-mode.service.ts');
  const textSizeModelsPath = join(rootDir, 'src', 'app', 'core', 'services', 'text-size', 'text-size.models.ts');
  const textSizeServicePath = join(rootDir, 'src', 'app', 'core', 'services', 'text-size', 'text-size.service.ts');
  const appConfigPath = join(rootDir, 'src', 'app', 'app.config.ts');

  const appCoreConfigSource = stripTsComments(readFileSync(appCoreConfigPath, 'utf8'));
  let storagePrefix = options.storagePrefixOverride?.trim();
  if (!storagePrefix) {
    const storagePrefixMatch = /\bstoragePrefix\s*:\s*['"]([^'"]+)['"]/.exec(appCoreConfigSource);
    if (!storagePrefixMatch?.[1]) {
      throw new Error(`Could not extract storagePrefix from ${appCoreConfigPath}.`);
    }
    storagePrefix = storagePrefixMatch[1];
  }

  const scssThemeColors = readThemeColorsFromScss(rootDir);

  const colorModeModelsSource = stripTsComments(readFileSync(colorModeModelsPath, 'utf8'));
  const colorModes = extractStringArrayConst(colorModeModelsSource, 'COLOR_MODES');
  const defaultColorModeQueryParam = extractStringConst(colorModeModelsSource, 'COLOR_MODE_QUERY_PARAM');

  const colorModeServiceSource = existsSync(colorModeServicePath)
    ? stripTsComments(readFileSync(colorModeServicePath, 'utf8'))
    : '';
  const defaultColorModeStorageSuffix = extractDefaultStorageSuffix(colorModeServiceSource, 'color-mode');

  const textSizeModelsSource = stripTsComments(readFileSync(textSizeModelsPath, 'utf8'));
  const textSizes = extractStringArrayConst(textSizeModelsSource, 'TEXT_SIZES');
  const defaultTextSizeQueryParam = extractStringConst(textSizeModelsSource, 'TEXT_SIZE_QUERY_PARAM');

  const textSizeServiceSource = existsSync(textSizeServicePath)
    ? stripTsComments(readFileSync(textSizeServicePath, 'utf8'))
    : '';
  const defaultTextSizeStorageSuffix = extractDefaultStorageSuffix(textSizeServiceSource, 'text-size');

  const cleanAppConfig = existsSync(appConfigPath) ? stripTsComments(readFileSync(appConfigPath, 'utf8')) : '';
  const colorModeOverrides = extractProviderConfigOverrides(cleanAppConfig, 'provideColorModeConfig');
  const textSizeOverrides = extractProviderConfigOverrides(cleanAppConfig, 'provideTextSizeConfig');

  const resolvedLight = colorModeOverrides.themeColors?.light ?? scssThemeColors?.light;
  const resolvedDark = colorModeOverrides.themeColors?.dark ?? scssThemeColors?.dark;
  const resolvedBackground = scssThemeColors?.background;
  const themeColors =
    resolvedLight && resolvedDark
      ? {
          light: resolvedLight,
          dark: resolvedDark,
          ...(resolvedBackground ? { background: resolvedBackground } : {})
        }
      : null;

  return {
    storagePrefix,
    themeColors,
    colorMode: {
      values: colorModes,
      queryParam: colorModeOverrides.queryParam || defaultColorModeQueryParam,
      storageKey: colorModeOverrides.storageKey || `${storagePrefix}${defaultColorModeStorageSuffix}`,
      syncColorSchemeMeta: colorModeOverrides.syncColorSchemeMeta !== false
    },
    textSize: {
      values: textSizes,
      queryParam: textSizeOverrides.queryParam || defaultTextSizeQueryParam,
      storageKey: textSizeOverrides.storageKey || `${storagePrefix}${defaultTextSizeStorageSuffix}`
    }
  };
}

/**
 * Builds the deterministic, Prettier-formatted anti-FOUC script content from the resolved config.
 * @param {ReturnType<typeof readAppearanceConfig>} config
 * @returns {string}
 */
export function buildAppearanceInitScript(config) {
  const colorModesLiteral = `[${config.colorMode.values.map(toSingleQuotedJs).join(', ')}]`;
  const textSizesLiteral = `[${config.textSize.values.map(toSingleQuotedJs).join(', ')}]`;
  const colorModeQueryParam = toSingleQuotedJs(config.colorMode.queryParam);
  const colorModeStorageKey = toSingleQuotedJs(config.colorMode.storageKey);
  const textSizeQueryParam = toSingleQuotedJs(config.textSize.queryParam);
  const textSizeStorageKey = toSingleQuotedJs(config.textSize.storageKey);

  const colorSchemeMetaBlock = config.colorMode.syncColorSchemeMeta
    ? [
        '      var colorSchemeMeta = document.querySelector(\'meta[name="color-scheme"]\');',
        '      if (colorSchemeMeta) {',
        "        colorSchemeMeta.setAttribute('content', colorMode === 'system' ? 'light dark' : colorMode);",
        '      }'
      ]
    : [];

  const themeColorMetaBlock =
    config.themeColors?.light && config.themeColors?.dark
      ? [
          '      var lightThemeMeta = document.querySelector(',
          '        \'meta[name="theme-color"][media="(prefers-color-scheme: light)"]\'',
          '      );',
          '      if (lightThemeMeta) {',
          `        lightThemeMeta.setAttribute('data-theme-color', ${toSingleQuotedJs(config.themeColors.light)});`,
          `        lightThemeMeta.setAttribute('content', colorMode === 'dark' ? ${toSingleQuotedJs(config.themeColors.dark)} : ${toSingleQuotedJs(config.themeColors.light)});`,
          '      }',
          '      var darkThemeMeta = document.querySelector(',
          '        \'meta[name="theme-color"][media="(prefers-color-scheme: dark)"]\'',
          '      );',
          '      if (darkThemeMeta) {',
          `        darkThemeMeta.setAttribute('data-theme-color', ${toSingleQuotedJs(config.themeColors.dark)});`,
          `        darkThemeMeta.setAttribute('content', colorMode === 'light' ? ${toSingleQuotedJs(config.themeColors.light)} : ${toSingleQuotedJs(config.themeColors.dark)});`,
          '      }'
        ]
      : [];

  return [
    '// Generated by scripts/sync-appearance-init.mjs — do not edit manually.',
    '(function () {',
    '  try {',
    '    var params = new URLSearchParams(window.location.search);',
    '    var getParam = function (name) {',
    '      var target = name.toLowerCase();',
    '      var match = null;',
    '      params.forEach(function (value, key) {',
    '        if (match === null && key.toLowerCase() === target) {',
    '          match = value;',
    '        }',
    '      });',
    '      return match;',
    '    };',
    '    var resolvePreference = function (allowed, paramName, storageKey) {',
    '      var raw = getParam(paramName);',
    '      var fromQuery = raw ? raw.trim().toLowerCase() : null;',
    '      if (fromQuery && allowed.indexOf(fromQuery) !== -1) {',
    '        return fromQuery;',
    '      }',
    '      var stored = localStorage.getItem(storageKey);',
    '      return stored && allowed.indexOf(stored) !== -1 ? stored : null;',
    '    };',
    '',
    `    var colorMode = resolvePreference(${colorModesLiteral}, ${colorModeQueryParam}, ${colorModeStorageKey});`,
    '    if (colorMode) {',
    "      document.documentElement.setAttribute('data-color-mode', colorMode);",
    ...colorSchemeMetaBlock,
    ...themeColorMetaBlock,
    '    }',
    '',
    `    var textSize = resolvePreference(${textSizesLiteral}, ${textSizeQueryParam}, ${textSizeStorageKey});`,
    '    if (textSize) {',
    "      document.documentElement.setAttribute('data-text-size', textSize);",
    '    }',
    '  } catch {',
    '    // Ignore storage/DOM access errors in restricted contexts',
    '  }',
    '})();',
    ''
  ].join('\n');
}

/**
 * Computes an 8-character uppercase hex content hash matching Angular/Express/Firebase
 * hashed static asset rules (`*-[0-9A-Za-z_-]{8}.js`).
 * @param {string} content
 * @returns {string}
 */
export function computeAppearanceInitHash(content) {
  return createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 8).toUpperCase();
}

/**
 * Lists existing `appearance-init*.js` files in `public/`.
 * @param {string} publicDir
 * @returns {string[]}
 */
export function findAppearanceInitFiles(publicDir) {
  if (!existsSync(publicDir)) {
    return [];
  }
  return readdirSync(publicDir)
    .filter((name) => APPEARANCE_INIT_FILE_PATTERN.test(name))
    .sort();
}

/**
 * Renders the managed inline `<!-- appearance-init:start -->` ... `<!-- appearance-init:end -->`
 * `<script nonce="__CSP_NONCE__">` block for `src/index.html` (Prettier-compatible).
 * @param {string} scriptContent
 * @param {string} [indent]
 * @returns {string}
 */
export function buildAppearanceInitHtmlBlock(scriptContent, indent = '    ') {
  const bodyIndent = `${indent}  `;
  const bodyLines = scriptContent
    .trimEnd()
    .split('\n')
    .filter((line) => !line.startsWith('// Generated by scripts/sync-appearance-init.mjs'))
    .map((line) => (line.length > 0 ? `${bodyIndent}${line}` : ''));

  return [
    `${indent}<!-- appearance-init:start -->`,
    `${indent}<script nonce="__CSP_NONCE__">`,
    ...bodyLines,
    `${indent}</script>`,
    `${indent}<!-- appearance-init:end -->`
  ].join('\n');
}

/**
 * Synchronizes the inline anti-FOUC `<script nonce="__CSP_NONCE__">` block and
 * theme-color meta tags in `src/index.html` with the TypeScript appearance configuration,
 * and cleans up any legacy `public/appearance-init*.js` files.
 *
 * @param {string} [rootDir]
 * @param {{ check?: boolean; dryRun?: boolean; storagePrefixOverride?: string }} [options]
 */
export function syncAppearanceInit(rootDir = DEFAULT_ROOT, options = {}) {
  const { check = false, dryRun = false, storagePrefixOverride } = options;
  const publicDir = join(rootDir, 'public');
  const indexHtmlPath = join(rootDir, 'src', 'index.html');

  const config = readAppearanceConfig(rootDir, { storagePrefixOverride });
  const content = buildAppearanceInitScript(config);
  const hash = computeAppearanceInitHash(content);
  const fileName = `appearance-init-${hash}.js`;
  const scriptSrc = `/${fileName}`;

  const staleFiles = findAppearanceInitFiles(publicDir);

  const indexHtml = readFileSync(indexHtmlPath, 'utf8');
  let updatedIndexHtml = indexHtml;
  const blockMatch = INLINE_BLOCK_PATTERN.exec(indexHtml);
  const legacyMatch = !blockMatch ? LEGACY_SCRIPT_TAG_PATTERN.exec(indexHtml) : null;

  if (!blockMatch && !legacyMatch) {
    throw new Error(
      `Could not find <!-- appearance-init:start --> ... <!-- appearance-init:end --> markers or legacy appearance-init <script> tag in ${indexHtmlPath}.`
    );
  }

  const indent = blockMatch?.[1] ?? legacyMatch?.[1] ?? '    ';
  const expectedBlock = buildAppearanceInitHtmlBlock(content, indent);

  if (blockMatch) {
    updatedIndexHtml = updatedIndexHtml.replace(INLINE_BLOCK_PATTERN, () => expectedBlock);
  } else {
    updatedIndexHtml = updatedIndexHtml.replace(LEGACY_SCRIPT_TAG_PATTERN, () => expectedBlock);
  }
  const scriptChanged = updatedIndexHtml !== indexHtml;

  let lightMetaChanged = false;
  let darkMetaChanged = false;
  if (config.themeColors) {
    if (LIGHT_THEME_COLOR_META_PATTERN.test(updatedIndexHtml)) {
      const next = updatedIndexHtml.replace(LIGHT_THEME_COLOR_META_PATTERN, `$1${config.themeColors.light}$3`);
      lightMetaChanged = next !== updatedIndexHtml;
      updatedIndexHtml = next;
    }
    if (DARK_THEME_COLOR_META_PATTERN.test(updatedIndexHtml)) {
      const next = updatedIndexHtml.replace(DARK_THEME_COLOR_META_PATTERN, `$1${config.themeColors.dark}$3`);
      darkMetaChanged = next !== updatedIndexHtml;
      updatedIndexHtml = next;
    }
  }
  const indexHtmlChanged = updatedIndexHtml !== indexHtml;

  const issues = [];
  if (staleFiles.length > 0) {
    issues.push(`Legacy external appearance-init file(s) found in public/: ${staleFiles.join(', ')}.`);
  }
  if (scriptChanged) {
    issues.push('src/index.html inline appearance-init <script> block is out of sync.');
  }
  if (lightMetaChanged && config.themeColors) {
    issues.push(`src/index.html light theme-color meta does not match "${config.themeColors.light}".`);
  }
  if (darkMetaChanged && config.themeColors) {
    issues.push(`src/index.html dark theme-color meta does not match "${config.themeColors.dark}".`);
  }

  const inSync = issues.length === 0;

  if (!check && !dryRun) {
    for (const stale of staleFiles) {
      rmSync(join(publicDir, stale), { force: true });
    }
    if (indexHtmlChanged) {
      writeFileSync(indexHtmlPath, updatedIndexHtml, 'utf8');
    }
  }

  return {
    config,
    content,
    hash,
    fileName,
    scriptSrc,
    inSync,
    issues,
    wroteScript: scriptChanged,
    removedFiles: staleFiles,
    updatedIndexHtml: indexHtmlChanged
  };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const check = args.has('--check');
  const dryRun = args.has('--dry-run');

  const result = syncAppearanceInit(DEFAULT_ROOT, { check, dryRun });

  if (check) {
    if (!result.inSync) {
      for (const issue of result.issues) {
        process.stderr.write(`[sync-appearance-init] ${issue}\n`);
      }
      process.stderr.write('[sync-appearance-init] Run "npm run sync:appearance-init" to regenerate.\n');
      process.exit(1);
    }
    process.stdout.write(`[sync-appearance-init] OK: inline appearance-init script (${result.hash}) is in sync.\n`);
    return;
  }

  if (result.inSync) {
    process.stdout.write(`[sync-appearance-init] Up to date: inline appearance-init (${result.hash})\n`);
    return;
  }

  const prefix = dryRun ? '[sync-appearance-init] (dry-run)' : '[sync-appearance-init]';
  for (const stale of result.removedFiles) {
    process.stdout.write(`${prefix} Removed legacy public/${stale}\n`);
  }
  if (result.updatedIndexHtml) {
    process.stdout.write(`${prefix} Updated inline appearance-init in src/index.html (${result.hash})\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`[sync-appearance-init] ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
