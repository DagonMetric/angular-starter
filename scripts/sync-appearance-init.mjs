#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(__dirname, '..');

export const APPEARANCE_INIT_FILE_PATTERN = /^appearance-init(?:-[0-9A-Za-z_-]{8})?\.js$/;
const SCRIPT_TAG_PATTERN = /<script\s+src="\/appearance-init(?:-[0-9A-Za-z_-]{8})?\.js"([^>]*)><\/script>/;
const LIGHT_THEME_COLOR_META_PATTERN =
  /(<meta\s+name="theme-color"\s+content=")([^"]*)("\s+media="\(prefers-color-scheme:\s*light\)"\s*\/?>)/;
const DARK_THEME_COLOR_META_PATTERN =
  /(<meta\s+name="theme-color"\s+content=")([^"]*)("\s+media="\(prefers-color-scheme:\s*dark\)"\s*\/?>)/;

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
 * `` `${this.siteConfig.storagePrefix}color-mode` ``
 * @param {string} source
 * @param {string} fallback
 * @returns {string}
 */
function extractDefaultStorageSuffix(source, fallback) {
  const match = /\$\{this\.siteConfig\.storagePrefix\}([^`]+)`/.exec(source);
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
  const siteConfigPath = join(rootDir, 'src', 'app', 'config', 'site.config.ts');
  const colorModeModelsPath = join(rootDir, 'src', 'app', 'core', 'services', 'color-mode', 'color-mode.models.ts');
  const colorModeServicePath = join(rootDir, 'src', 'app', 'core', 'services', 'color-mode', 'color-mode.service.ts');
  const textSizeModelsPath = join(rootDir, 'src', 'app', 'core', 'services', 'text-size', 'text-size.models.ts');
  const textSizeServicePath = join(rootDir, 'src', 'app', 'core', 'services', 'text-size', 'text-size.service.ts');
  const appConfigPath = join(rootDir, 'src', 'app', 'app.config.ts');

  const siteConfigSource = stripTsComments(readFileSync(siteConfigPath, 'utf8'));
  let storagePrefix = options.storagePrefixOverride?.trim();
  if (!storagePrefix) {
    const storagePrefixMatch = /\bstoragePrefix\s*:\s*['"]([^'"]+)['"]/.exec(siteConfigSource);
    if (!storagePrefixMatch?.[1]) {
      throw new Error(`Could not extract storagePrefix from ${siteConfigPath}.`);
    }
    storagePrefix = storagePrefixMatch[1];
  }

  const siteThemeColors = extractThemeColors(siteConfigSource);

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

  const resolvedLight = colorModeOverrides.themeColors?.light ?? siteThemeColors?.light;
  const resolvedDark = colorModeOverrides.themeColors?.dark ?? siteThemeColors?.dark;
  const resolvedBackground = siteThemeColors?.background;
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
          '      var lightThemeMeta = document.querySelector(\'meta[name="theme-color"][media="(prefers-color-scheme: light)"]\');',
          '      if (lightThemeMeta) {',
          `        lightThemeMeta.setAttribute('content', colorMode === 'dark' ? ${toSingleQuotedJs(config.themeColors.dark)} : ${toSingleQuotedJs(config.themeColors.light)});`,
          '      }',
          '      var darkThemeMeta = document.querySelector(\'meta[name="theme-color"][media="(prefers-color-scheme: dark)"]\');',
          '      if (darkThemeMeta) {',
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
 * Synchronizes `public/appearance-init-<HASH>.js` and `src/index.html` with the
 * TypeScript appearance configuration.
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
  const targetFilePath = join(publicDir, fileName);

  const existingFiles = findAppearanceInitFiles(publicDir);
  const staleFiles = existingFiles.filter((name) => name !== fileName);
  const targetExistsWithSameContent = existsSync(targetFilePath) && readFileSync(targetFilePath, 'utf8') === content;

  const indexHtml = readFileSync(indexHtmlPath, 'utf8');
  if (!SCRIPT_TAG_PATTERN.test(indexHtml)) {
    throw new Error(`Could not find appearance-init <script> tag in ${indexHtmlPath}.`);
  }
  let updatedIndexHtml = indexHtml.replace(SCRIPT_TAG_PATTERN, `<script src="${scriptSrc}"$1></script>`);
  const scriptSrcChanged = updatedIndexHtml !== indexHtml;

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

  const manifestPath = join(publicDir, 'manifest.webmanifest');
  let manifestChanged = false;
  /** @type {string | null} */
  let updatedManifestContent = null;
  if (config.themeColors && existsSync(manifestPath)) {
    const manifestRaw = readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(manifestRaw);
    const targetThemeColor = config.themeColors.light;
    const targetBgColor = config.themeColors.background;

    if (manifest.theme_color !== targetThemeColor) {
      manifest.theme_color = targetThemeColor;
      manifestChanged = true;
    }
    if (targetBgColor && manifest.background_color !== targetBgColor) {
      manifest.background_color = targetBgColor;
      manifestChanged = true;
    }
    if (manifestChanged) {
      const trailingNewline = manifestRaw.endsWith('\n') ? '\n' : '';
      updatedManifestContent = `${JSON.stringify(manifest, null, 2)}${trailingNewline}`;
    }
  }

  const issues = [];
  if (!targetExistsWithSameContent) {
    issues.push(`Expected public/${fileName} with up-to-date generated content.`);
  }
  if (staleFiles.length > 0) {
    issues.push(`Stale appearance-init file(s) found in public/: ${staleFiles.join(', ')}.`);
  }
  if (scriptSrcChanged) {
    issues.push(`src/index.html does not reference "${scriptSrc}".`);
  }
  if (lightMetaChanged && config.themeColors) {
    issues.push(`src/index.html light theme-color meta does not match "${config.themeColors.light}".`);
  }
  if (darkMetaChanged && config.themeColors) {
    issues.push(`src/index.html dark theme-color meta does not match "${config.themeColors.dark}".`);
  }
  if (manifestChanged && config.themeColors) {
    issues.push(`public/manifest.webmanifest theme_color/background_color does not match site.config.ts themeColors.`);
  }

  const inSync = issues.length === 0;

  if (!check && !dryRun) {
    mkdirSync(publicDir, { recursive: true });
    if (!targetExistsWithSameContent) {
      writeFileSync(targetFilePath, content, 'utf8');
    }
    for (const stale of staleFiles) {
      rmSync(join(publicDir, stale), { force: true });
    }
    if (indexHtmlChanged) {
      writeFileSync(indexHtmlPath, updatedIndexHtml, 'utf8');
    }
    if (manifestChanged && updatedManifestContent !== null) {
      writeFileSync(manifestPath, updatedManifestContent, 'utf8');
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
    wroteScript: !targetExistsWithSameContent,
    removedFiles: staleFiles,
    updatedIndexHtml: indexHtmlChanged,
    updatedManifest: manifestChanged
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
    process.stdout.write(`[sync-appearance-init] OK: public/${result.fileName} is in sync.\n`);
    return;
  }

  if (result.inSync) {
    process.stdout.write(`[sync-appearance-init] Up to date: public/${result.fileName}\n`);
    return;
  }

  const prefix = dryRun ? '[sync-appearance-init] (dry-run)' : '[sync-appearance-init]';
  if (result.wroteScript) {
    process.stdout.write(`${prefix} Generated public/${result.fileName}\n`);
  }
  for (const stale of result.removedFiles) {
    process.stdout.write(`${prefix} Removed stale public/${stale}\n`);
  }
  if (result.updatedIndexHtml) {
    process.stdout.write(`${prefix} Updated src/index.html -> ${result.scriptSrc}\n`);
  }
  if (result.updatedManifest) {
    process.stdout.write(`${prefix} Updated public/manifest.webmanifest theme_color/background_color\n`);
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
