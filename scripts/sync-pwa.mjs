#!/usr/bin/env node
/**
 * Synchronizes PWA assets (`public/manifest.webmanifest`) and PWA HTML tags
 * (`<!-- pwa:start -->` ... `<!-- pwa:end -->` in `src/index.html`) with
 * `SITE_CONFIG` (`src/app/config/site.config.ts`) and the default language
 * translation dictionary (`src/app/config/i18n/<defaultLanguage>.ts`).
 *
 * When `pwa: true`, ensures `public/manifest.webmanifest` and PWA HTML tags exist
 * and stay synced with `name`, `short_name`, `description`, `theme_color`, and
 * `background_color`.
 *
 * When `pwa: false` (or omitted), removes `public/manifest.webmanifest` and strips
 * the PWA HTML tags between `<!-- pwa:start -->` and `<!-- pwa:end -->`.
 *
 * Usage:
 *   node scripts/sync-pwa.mjs
 *   node scripts/sync-pwa.mjs --check
 *   node scripts/sync-pwa.mjs --dry-run
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(__dirname, '..');

const PWA_BLOCK_PATTERN = /([ \t]*)<!--\s*pwa:start\s*-->[\s\S]*?<!--\s*pwa:end\s*-->/;

/**
 * Strips single-line and multi-line comments from TypeScript source while
 * preserving string literals.
 * @param {string} source
 * @returns {string}
 */
function stripTsComments(source) {
  return source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) =>
    m.startsWith('//') || m.startsWith('/*') ? '' : m
  );
}

/**
 * Decodes a single- or double-quoted TypeScript string literal body.
 * @param {string} raw
 * @returns {string}
 */
function decodeTsStringLiteral(raw) {
  return raw.replace(/\\(['"\\nrt])/g, (_match, ch) => {
    switch (ch) {
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      default:
        return ch;
    }
  });
}

/**
 * Escapes text for safe embedding inside a double-quoted HTML attribute value.
 * @param {string} value
 * @returns {string}
 */
function escapeHtmlAttr(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/**
 * Escapes a string for use in a RegExp.
 * @param {string} value
 * @returns {string}
 */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extracts a string property from a TS object literal (e.g. `titleKey: 'site.title'`).
 * @param {string} source
 * @param {string} propName
 * @returns {string | null}
 */
function extractStringProp(source, propName) {
  const regex = new RegExp(`\\b${escapeRegExp(propName)}\\s*:\\s*(['"])((?:\\\\.|(?!\\1)[^\\\\])*)\\1`);
  const match = regex.exec(source);
  return match ? decodeTsStringLiteral(match[2]).trim() : null;
}

/**
 * Extracts a boolean property from a TS object literal (e.g. `pwa: true`).
 * @param {string} source
 * @param {string} propName
 * @returns {boolean | null}
 */
function extractBooleanProp(source, propName) {
  const regex = new RegExp(`\\b${escapeRegExp(propName)}\\s*:\\s*(true|false)\\b`);
  const match = regex.exec(source);
  return match ? match[1] === 'true' : null;
}

/**
 * Extracts `themeColors: { light, dark, background }` from `site.config.ts`.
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

  const light = extractStringProp(body, 'light');
  if (light) {
    colors.light = light;
  }
  const dark = extractStringProp(body, 'dark');
  if (dark) {
    colors.dark = dark;
  }
  const background = extractStringProp(body, 'background');
  if (background) {
    colors.background = background;
  }

  return Object.keys(colors).length > 0 ? colors : null;
}

/**
 * Extracts a translation string by key from an i18n dictionary TS file, e.g.:
 * `'site.title': 'Angular Starter'` or multi-line `'site.description':\n  '...'`.
 * @param {string} dictSource
 * @param {string} key
 * @returns {string | null}
 */
export function extractTranslationValue(dictSource, key) {
  const escapedKey = escapeRegExp(key);
  const regex = new RegExp(`['"]${escapedKey}['"]\\s*:\\s*(['"])((?:\\\\.|(?!\\1)[^\\\\])*)\\1`);
  const match = regex.exec(dictSource);
  return match ? decodeTsStringLiteral(match[2]).trim() : null;
}

/**
 * Reads PWA configuration from `src/app/config/site.config.ts` and the default
 * language i18n dictionary under `src/app/config/i18n/`.
 * @param {string} [rootDir]
 * @returns {{
 *   enabled: boolean;
 *   defaultLanguage: string;
 *   name: string;
 *   shortName: string;
 *   description: string;
 *   themeColor: string | null;
 *   backgroundColor: string | null;
 * }}
 */
export function readPwaConfig(rootDir = DEFAULT_ROOT, options = {}) {
  const siteConfigPath = join(rootDir, 'src', 'app', 'config', 'site.config.ts');
  const siteConfigSource = stripTsComments(readFileSync(siteConfigPath, 'utf8'));

  const enabled = extractBooleanProp(siteConfigSource, 'pwa') === true;
  const defaultLanguage = extractStringProp(siteConfigSource, 'defaultLanguage') || 'en';
  const titleKey = extractStringProp(siteConfigSource, 'titleKey');
  const shortTitleKey = extractStringProp(siteConfigSource, 'shortTitleKey');
  const descriptionKey = extractStringProp(siteConfigSource, 'descriptionKey');
  const themeColors = extractThemeColors(siteConfigSource);

  if (!titleKey) {
    throw new Error(`Could not extract titleKey from ${siteConfigPath}.`);
  }
  if (!descriptionKey) {
    throw new Error(`Could not extract descriptionKey from ${siteConfigPath}.`);
  }

  const dictPath = join(rootDir, 'src', 'app', 'config', 'i18n', `${defaultLanguage}.ts`);
  if (!existsSync(dictPath)) {
    throw new Error(`Could not find default language dictionary at ${dictPath}.`);
  }

  const dictSource = stripTsComments(readFileSync(dictPath, 'utf8'));
  const resolvedName = options.nameOverride?.trim() || extractTranslationValue(dictSource, titleKey);
  if (!resolvedName) {
    throw new Error(`Could not resolve translation key "${titleKey}" in ${dictPath}.`);
  }

  const resolvedShortName =
    options.shortNameOverride?.trim() ||
    (shortTitleKey ? extractTranslationValue(dictSource, shortTitleKey) : null) ||
    resolvedName;
  const description = options.descriptionOverride?.trim() || extractTranslationValue(dictSource, descriptionKey);
  if (!description) {
    throw new Error(`Could not resolve translation key "${descriptionKey}" in ${dictPath}.`);
  }

  return {
    enabled,
    defaultLanguage,
    name: resolvedName,
    shortName: resolvedShortName,
    description,
    themeColor: themeColors?.light ?? null,
    backgroundColor: themeColors?.background ?? null
  };
}

/**
 * Builds the canonical default Web App Manifest object.
 * @param {ReturnType<typeof readPwaConfig>} config
 * @returns {Record<string, unknown>}
 */
export function buildDefaultManifest(config) {
  return {
    name: config.name,
    short_name: config.shortName,
    description: config.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: config.backgroundColor ?? '#ffffff',
    theme_color: config.themeColor ?? '#005cbb',
    icons: [
      {
        src: '/icons/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any'
      },
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  };
}

/**
 * Renders the managed `<!-- pwa:start -->` ... `<!-- pwa:end -->` HTML block for `src/index.html`.
 * @param {ReturnType<typeof readPwaConfig>} config
 * @param {string} indent
 * @returns {string}
 */
export function buildPwaHeadBlock(config, indent = '    ') {
  if (!config.enabled) {
    return `${indent}<!-- pwa:start -->\n${indent}<!-- pwa:end -->`;
  }

  return [
    `${indent}<!-- pwa:start -->`,
    `${indent}<link rel="manifest" href="/manifest.webmanifest" />`,
    `${indent}<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />`,
    `${indent}<meta name="apple-mobile-web-app-title" content="${escapeHtmlAttr(config.shortName)}" />`,
    `${indent}<!-- pwa:end -->`
  ].join('\n');
}

/**
 * Synchronizes `public/manifest.webmanifest` and PWA HTML tags in `src/index.html`
 * with `SITE_CONFIG` (`pwa`, `titleKey`, `shortTitleKey`, `descriptionKey`, `themeColors`).
 *
 * @param {string} [rootDir]
 * @param {{ check?: boolean; dryRun?: boolean }} [options]
 * @returns {{
 *   config: ReturnType<typeof readPwaConfig>;
 *   inSync: boolean;
 *   issues: string[];
 *   updatedIndexHtml: boolean;
 *   updatedManifest: boolean;
 *   removedManifest: boolean;
 * }}
 */
export function syncPwaFiles(rootDir = DEFAULT_ROOT, options = {}) {
  const { check = false, dryRun = false, nameOverride, shortNameOverride, descriptionOverride } = options;
  const publicDir = join(rootDir, 'public');
  const manifestPath = join(publicDir, 'manifest.webmanifest');
  const indexHtmlPath = join(rootDir, 'src', 'index.html');

  const config = readPwaConfig(rootDir, { nameOverride, shortNameOverride, descriptionOverride });

  const indexHtml = readFileSync(indexHtmlPath, 'utf8');
  const blockMatch = PWA_BLOCK_PATTERN.exec(indexHtml);
  if (!blockMatch) {
    throw new Error(`Could not find <!-- pwa:start --> ... <!-- pwa:end --> markers in ${indexHtmlPath}.`);
  }

  const indent = blockMatch[1] ?? '    ';
  const expectedPwaBlock = buildPwaHeadBlock(config, indent);
  const updatedIndexHtmlContent = indexHtml.replace(PWA_BLOCK_PATTERN, expectedPwaBlock);
  const updatedIndexHtml = updatedIndexHtmlContent !== indexHtml;

  const manifestExists = existsSync(manifestPath);
  let updatedManifest = false;
  let removedManifest = false;
  /** @type {string | null} */
  let nextManifestContent = null;

  /** @type {string[]} */
  const issues = [];

  if (config.enabled) {
    let manifest;
    if (manifestExists) {
      const raw = readFileSync(manifestPath, 'utf8');
      manifest = JSON.parse(raw);
      manifest.name = config.name;
      manifest.short_name = config.shortName;
      manifest.description = config.description;
      if (config.backgroundColor) {
        manifest.background_color = config.backgroundColor;
      }
      if (config.themeColor) {
        manifest.theme_color = config.themeColor;
      }
      nextManifestContent = `${JSON.stringify(manifest, null, 2)}\n`;
      if (nextManifestContent !== raw) {
        updatedManifest = true;
        issues.push('public/manifest.webmanifest is out of sync with site.config.ts and default i18n dictionary.');
      }
    } else {
      manifest = buildDefaultManifest(config);
      nextManifestContent = `${JSON.stringify(manifest, null, 2)}\n`;
      updatedManifest = true;
      issues.push('public/manifest.webmanifest is missing while SITE_CONFIG.pwa is true.');
    }

    if (updatedIndexHtml) {
      issues.push('src/index.html PWA tags are out of sync with site.config.ts (pwa: true).');
    }
  } else {
    if (manifestExists) {
      removedManifest = true;
      issues.push('public/manifest.webmanifest exists while SITE_CONFIG.pwa is false.');
    }
    if (updatedIndexHtml) {
      issues.push('src/index.html contains PWA tags while SITE_CONFIG.pwa is false.');
    }
  }

  const inSync = issues.length === 0;

  if (!check && !dryRun) {
    if (updatedIndexHtml) {
      writeFileSync(indexHtmlPath, updatedIndexHtmlContent, 'utf8');
    }
    if (config.enabled && updatedManifest && nextManifestContent !== null) {
      mkdirSync(publicDir, { recursive: true });
      writeFileSync(manifestPath, nextManifestContent, 'utf8');
    } else if (!config.enabled && removedManifest) {
      rmSync(manifestPath, { force: true });
    }
  }

  return {
    config,
    inSync,
    issues,
    updatedIndexHtml,
    updatedManifest,
    removedManifest
  };
}

function runCli() {
  const args = new Set(process.argv.slice(2));
  const check = args.has('--check');
  const dryRun = args.has('--dry-run');

  const result = syncPwaFiles(DEFAULT_ROOT, { check, dryRun });

  if (check) {
    if (!result.inSync) {
      for (const issue of result.issues) {
        process.stderr.write(`[sync-pwa] ${issue}\n`);
      }
      process.stderr.write('[sync-pwa] Run "npm run sync:pwa" to synchronize PWA files and index.html.\n');
      process.exit(1);
    }
    process.stdout.write(`[sync-pwa] OK (pwa: ${String(result.config.enabled)}).\n`);
    return;
  }

  if (result.inSync) {
    process.stdout.write(`[sync-pwa] Up to date (pwa: ${String(result.config.enabled)}).\n`);
    return;
  }

  const prefix = dryRun ? '[sync-pwa] (dry-run)' : '[sync-pwa]';
  if (result.updatedManifest) {
    process.stdout.write(`${prefix} Synced public/manifest.webmanifest\n`);
  }
  if (result.removedManifest) {
    process.stdout.write(`${prefix} Removed public/manifest.webmanifest (pwa: false)\n`);
  }
  if (result.updatedIndexHtml) {
    process.stdout.write(`${prefix} Updated src/index.html PWA tags (pwa: ${String(result.config.enabled)})\n`);
  }
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  try {
    runCli();
  } catch (error) {
    process.stderr.write(`[sync-pwa] ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
