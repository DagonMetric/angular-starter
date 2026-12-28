#!/usr/bin/env node
/**
 * Build wrapper around `ng build` that forwards optional build-time environment
 * variables (such as `ALLOW_SEARCH_INDEXING` and `SITE_URL`) via Angular CLI
 * `--define` flags without mutating tracked files in Git.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { normalizeSiteUrl, resolveEnvironmentSiteUrl, syncSeoFiles } from './sync-seo-files.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');

export const ALLOW_SEARCH_INDEXING_DEFINE_KEY = 'APP_ALLOW_SEARCH_INDEXING';
export const SITE_URL_DEFINE_KEY = 'APP_SITE_URL';

/**
 * Parses a boolean environment variable (`true`/`1`/`yes` or `false`/`0`/`no`).
 * Returns `undefined` when unset or empty; throws on invalid non-empty values.
 */
export function parseBooleanEnv(rawValue, varName = 'ALLOW_SEARCH_INDEXING') {
  if (rawValue === undefined || rawValue === null) {
    return undefined;
  }

  const normalized = String(rawValue).trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }

  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }

  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }

  throw new Error(`Invalid boolean value for ${varName}: "${rawValue}". Expected true/false/1/0/yes/no.`);
}

/**
 * Parses an HTTP(S) URL environment variable and strips trailing slashes.
 * Returns `undefined` when unset or empty; throws on invalid non-empty values.
 */
export function parseUrlEnv(rawValue, varName = 'SITE_URL') {
  if (rawValue === undefined || rawValue === null) {
    return undefined;
  }

  const normalized = String(rawValue).trim().replace(/\/+$/, '');
  if (!normalized) {
    return undefined;
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(`Invalid URL value for ${varName}: "${rawValue}". Expected an http:// or https:// URL.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid URL protocol for ${varName}: "${rawValue}". Expected http:// or https://.`);
  }

  return normalized;
}

function extractExplicitDefineValue(args, key) {
  const prefix = `${key}=`;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--define' && typeof args[i + 1] === 'string' && args[i + 1].startsWith(prefix)) {
      return args[i + 1].slice(prefix.length);
    }
    if (arg.startsWith(`--define=${prefix}`)) {
      return arg.slice(`--define=${prefix}`.length);
    }
  }
  return undefined;
}

function hasExplicitDefine(args, key) {
  return extractExplicitDefineValue(args, key) !== undefined;
}

/**
 * Extracts the Angular CLI build configuration (`--configuration` / `-c`),
 * defaulting to `'production'`.
 */
export function extractBuildConfiguration(cliArgs = []) {
  for (let i = 0; i < cliArgs.length; i += 1) {
    const arg = cliArgs[i];
    if ((arg === '--configuration' || arg === '-c') && typeof cliArgs[i + 1] === 'string') {
      return cliArgs[i + 1];
    }
    if (arg.startsWith('--configuration=')) {
      return arg.slice('--configuration='.length);
    }
    if (arg.startsWith('-c=')) {
      return arg.slice('-c='.length);
    }
  }
  return 'production';
}

/**
 * Resolves the effective `siteUrl` for a build from explicit CLI `--define`,
 * `SITE_URL` env var, or the active Angular build configuration's environment file.
 */
export function resolveEffectiveBuildSiteUrl(cliArgs = [], env = process.env, rootDir = ROOT) {
  const explicitDefine = extractExplicitDefineValue(cliArgs, SITE_URL_DEFINE_KEY);
  if (typeof explicitDefine === 'string') {
    let rawUrl = explicitDefine.trim();
    if ((rawUrl.startsWith('"') && rawUrl.endsWith('"')) || (rawUrl.startsWith("'") && rawUrl.endsWith("'"))) {
      try {
        rawUrl = JSON.parse(rawUrl);
      } catch {
        rawUrl = rawUrl.slice(1, -1);
      }
    }
    return normalizeSiteUrl(rawUrl, SITE_URL_DEFINE_KEY);
  }

  const envSiteUrl = parseUrlEnv(env['SITE_URL'], 'SITE_URL');
  if (typeof envSiteUrl === 'string') {
    return envSiteUrl;
  }

  return resolveEnvironmentSiteUrl(rootDir, extractBuildConfiguration(cliArgs));
}

/**
 * Builds the argument list passed to Angular CLI (`ng build ...`).
 */
export function buildNgBuildArgs(cliArgs = [], env = process.env) {
  const args = ['build', ...cliArgs];
  const allowSearchIndexing = parseBooleanEnv(env['ALLOW_SEARCH_INDEXING'], 'ALLOW_SEARCH_INDEXING');
  const siteUrl = parseUrlEnv(env['SITE_URL'], 'SITE_URL');

  if (typeof allowSearchIndexing === 'boolean' && !hasExplicitDefine(cliArgs, ALLOW_SEARCH_INDEXING_DEFINE_KEY)) {
    args.push('--define', `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=${String(allowSearchIndexing)}`);
  }

  if (typeof siteUrl === 'string' && !hasExplicitDefine(cliArgs, SITE_URL_DEFINE_KEY)) {
    args.push('--define', `${SITE_URL_DEFINE_KEY}=${JSON.stringify(siteUrl)}`);
  }

  return args;
}

const ICONS_FONT_PATTERN = /^material-symbols-outlined-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_FONT_PATTERN = /^inter-latin-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_FONT_PATTERN = /^noto-sans-myanmar-myanmar-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;

const FONT_PRELOAD_TAG_REGEX = /\r?\n?[ \t]*<link\b(?=[^>]*\brel=["']preload["'])(?=[^>]*\bas=["']font["'])[^>]*>/gi;

const SEO_HEAD_TAG_REGEX =
  /(?:<meta\b[^>]*\b(?:name=["'](?:description|robots|twitter:[^"']+)["']|property=["'](?:og:[^"']+|article:[^"']+)["'])[^>]*>|<link\b[^>]*\brel=["'](?:canonical|alternate|prev|next)["'][^>]*>|<script\b[^>]*\bid=["']app-seo-json-ld["'][^>]*>[\s\S]*?<\/script>)/gi;

const UNUSED_CSP_NONCE_ATTR_REGEX = /\s+(?:nonce|ngCspNonce)=["']__CSP_NONCE__["']/gi;

/**
 * Discovers built hashed critical WOFF2 font URLs under `distBrowserDir`.
 * @param {string} distBrowserDir
 */
export function findBuiltCriticalFonts(distBrowserDir) {
  /** @type {{ icons: string | null, latin: string | null, myanmar: string | null }} */
  const found = { icons: null, latin: null, myanmar: null };
  if (!existsSync(distBrowserDir)) {
    return found;
  }

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const href = `/${relative(distBrowserDir, fullPath).replaceAll('\\', '/')}`;
        if (!found.icons && ICONS_FONT_PATTERN.test(entry.name)) {
          found.icons = href;
        } else if (!found.latin && LATIN_FONT_PATTERN.test(entry.name)) {
          found.latin = href;
        } else if (!found.myanmar && MYANMAR_FONT_PATTERN.test(entry.name)) {
          found.myanmar = href;
        }
      }
    }
  }

  walk(distBrowserDir);
  return found;
}

/**
 * Finds built hashed critical font assets under `distBrowserDir` (e.g. `media/material-symbols-outlined-<HASH>.woff2`)
 * and returns their root-relative URLs sorted deterministically.
 */
export function findCriticalFontPreloadHrefs(distBrowserDir) {
  const fonts = findBuiltCriticalFonts(distBrowserDir);
  return [fonts.icons, fonts.latin, fonts.myanmar].filter((href) => typeof href === 'string' && href.length > 0).sort();
}

/**
 * Optimizes a single HTML document's `<head>` by placing locale-aware critical font preloads
 * directly after `<meta name="viewport">` and hoisting SEO metadata before inlined `<style>` tags.
 * Leaves executable inline `<script>` bodies untouched so CSP SHA-256 hashes stay valid.
 * @param {string} html
 * @param {{
 *   fonts: { icons: string | null, latin: string | null, myanmar: string | null },
 *   isMyanmar?: boolean,
 *   stripUnusedCspNoncePlaceholders?: boolean
 * }} options
 */
export function optimizeHtmlDocumentHead(html, options) {
  let documentHtml = html;
  if (options.stripUnusedCspNoncePlaceholders) {
    documentHtml = documentHtml.replace(UNUSED_CSP_NONCE_ATTR_REGEX, '');
  }

  const headOpenMatch = /<head\b[^>]*>/i.exec(documentHtml);
  const headCloseIndex = documentHtml.search(/<\/head>/i);
  if (!headOpenMatch || headCloseIndex === -1) {
    return documentHtml;
  }

  const headStart = headOpenMatch.index + headOpenMatch[0].length;
  const originalHead = documentHtml.slice(headStart, headCloseIndex);
  const isMyanmarDoc =
    options.isMyanmar ?? /<html\b[^>]*\blang=["']my\b/i.test(documentHtml.slice(0, headOpenMatch.index));

  let workingHead = originalHead.replace(FONT_PRELOAD_TAG_REGEX, '');

  const desiredFontHrefs = [options.fonts.icons, isMyanmarDoc ? options.fonts.myanmar : options.fonts.latin].filter(
    (href) => typeof href === 'string' && href.length > 0
  );
  const preloadMarkup = desiredFontHrefs
    .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`)
    .join('');

  /** @type {string[]} */
  const seoTags = [];
  workingHead = workingHead.replace(SEO_HEAD_TAG_REGEX, (tag) => {
    seoTags.push(tag);
    return '';
  });

  if (preloadMarkup) {
    const viewportMatch = /<meta\b[^>]*\bname=["']viewport["'][^>]*>/i.exec(workingHead);
    if (viewportMatch) {
      const insertPos = viewportMatch.index + viewportMatch[0].length;
      workingHead = `${workingHead.slice(0, insertPos)}\n    ${preloadMarkup}${workingHead.slice(insertPos)}`;
    } else {
      workingHead = `${preloadMarkup}${workingHead}`;
    }
  }

  if (seoTags.length > 0) {
    const seoMarkup = seoTags.join('');
    const firstStyleMatch = /<link\b[^>]*\brel=["']stylesheet["'][^>]*>|<style\b[^>]*>/i.exec(workingHead);
    if (firstStyleMatch) {
      workingHead = `${workingHead.slice(0, firstStyleMatch.index)}${seoMarkup}${workingHead.slice(firstStyleMatch.index)}`;
    } else {
      workingHead = `${workingHead}${seoMarkup}`;
    }
  }

  return `${documentHtml.slice(0, headStart)}${workingHead}${documentHtml.slice(headCloseIndex)}`;
}

/**
 * Optimizes `<head>` font preloads and SEO tag order across every built `.html` file in
 * `distBrowserDir` and (when present) `distServerDir/index.server.html` (idempotent).
 * @param {string} distBrowserDir
 * @param {string} [distServerDir]
 * @param {{ stripUnusedCspNoncePlaceholders?: boolean }} [options]
 */
export function optimizeBuiltHtmlHeads(distBrowserDir, distServerDir, options = {}) {
  const fonts = findBuiltCriticalFonts(distBrowserDir);
  const fontHrefs = [fonts.icons, fonts.latin, fonts.myanmar]
    .filter((href) => typeof href === 'string' && href.length > 0)
    .sort();
  const stripUnusedCspNoncePlaceholders = options.stripUnusedCspNoncePlaceholders === true;

  let updatedHtmlFiles = 0;

  /**
   * @param {string} filePath
   * @param {boolean | undefined} isMyanmar
   * @param {boolean} stripNonces
   */
  function processHtmlFile(filePath, isMyanmar, stripNonces) {
    const before = readFileSync(filePath, 'utf8');
    const after = optimizeHtmlDocumentHead(before, {
      fonts,
      isMyanmar,
      stripUnusedCspNoncePlaceholders: stripNonces
    });
    if (after !== before) {
      writeFileSync(filePath, after, 'utf8');
      updatedHtmlFiles += 1;
    }
  }

  function walkHtml(dir) {
    if (!existsSync(dir)) {
      return;
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walkHtml(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
        const rel = relative(distBrowserDir, fullPath).replaceAll('\\', '/');
        const isMyanmarPath = rel === 'my/index.html' || rel.startsWith('my/');
        processHtmlFile(fullPath, isMyanmarPath ? true : undefined, stripUnusedCspNoncePlaceholders);
      }
    }
  }

  walkHtml(distBrowserDir);

  if (distServerDir) {
    const serverIndexPath = join(distServerDir, 'index.server.html');
    if (existsSync(serverIndexPath)) {
      processHtmlFile(serverIndexPath, false, false);
    }
  }

  return { fontHrefs, fonts, updatedHtmlFiles };
}

/**
 * Backwards-compatible alias for `optimizeBuiltHtmlHeads(distBrowserDir)`.
 * @param {string} distBrowserDir
 */
export function injectCriticalFontPreloads(distBrowserDir) {
  const { fontHrefs, updatedHtmlFiles } = optimizeBuiltHtmlHeads(distBrowserDir);
  return { fontHrefs, updatedHtmlFiles };
}

function runCli() {
  const cliArgs = process.argv.slice(2);
  const ngBin = join(ROOT, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  const args = buildNgBuildArgs(cliArgs, process.env);
  const effectiveSiteUrl = resolveEffectiveBuildSiteUrl(cliArgs, process.env, ROOT);
  const result = spawnSync(process.execPath, [ngBin, ...args], {
    cwd: ROOT,
    stdio: 'inherit'
  });

  if (result.error) {
    throw result.error;
  }

  const exitStatus = result.status ?? 1;
  if (exitStatus === 0) {
    const distBrowserDir = join(ROOT, 'dist', 'app', 'browser');
    if (existsSync(distBrowserDir)) {
      const seoSyncResult = syncSeoFiles(ROOT, {
        targetDir: distBrowserDir,
        siteUrl: effectiveSiteUrl
      });
      if (seoSyncResult.updatedFiles.length > 0) {
        process.stdout.write(
          `[build-app] Synced ${seoSyncResult.updatedFiles.join(', ')} with siteUrl ${seoSyncResult.siteUrl}.\n`
        );
      }

      const distServerDir = join(ROOT, 'dist', 'app', 'server');
      const isStaticOnlyBuild = !existsSync(distServerDir);
      const headResult = optimizeBuiltHtmlHeads(distBrowserDir, distServerDir, {
        stripUnusedCspNoncePlaceholders: isStaticOnlyBuild
      });
      if (headResult.updatedHtmlFiles > 0) {
        process.stdout.write(
          `[build-app] Optimized <head> font preloads & SEO tag order in ${headResult.updatedHtmlFiles} HTML file(s).\n`
        );
      }
    }
  }

  process.exit(exitStatus);
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  try {
    runCli();
  } catch (error) {
    process.stderr.write(`[build-app] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
