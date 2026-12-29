#!/usr/bin/env node
/**
 * Build wrapper around `ng build` that forwards optional build-time environment
 * variables (such as `ALLOW_SEARCH_INDEXING` and `SITE_URL`) via Angular CLI
 * `--define` flags without mutating tracked files in Git.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib';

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
 * Returns `true` when the active build is a static/SPA build (by `--configuration` tokens
 * `static` or `spa`, or when `dist/app/server` does not exist on disk). Checking configuration
 * tokens prevents stale `dist/app/server` directories from previous SSR builds from misclassifying
 * static/SPA builds as SSR.
 */
export function isStaticOnlyBuild(cliArgs = [], distServerDir = join(ROOT, 'dist', 'app', 'server')) {
  const configTokens = extractBuildConfiguration(cliArgs)
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (configTokens.includes('static') || configTokens.includes('spa')) {
    return true;
  }
  return !existsSync(distServerDir);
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
const LATIN_VARIABLE_FONT_PATTERN = /^inter-latin-wght-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_FONT_PATTERN = /^inter-latin-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_HEADING_FONT_PATTERN = /^inter-latin-600-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_VARIABLE_FONT_PATTERN = /^noto-sans-myanmar-myanmar-wght-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_FONT_PATTERN = /^noto-sans-myanmar-myanmar-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_HEADING_FONT_PATTERN = /^noto-sans-myanmar-myanmar-600-normal-[0-9A-Za-z_-]{8}\.woff2$/;

const MAIN_BUNDLE_PATTERN = /^main-[0-9A-Za-z_-]{8}\.js$/;
const JS_CHUNK_PATTERN = /^chunk-[0-9A-Za-z_-]{8}\.js$/;
const MY_TRANSLATIONS_IMPORT_PATTERN = /["']\.\/(chunk-[0-9A-Za-z_-]{8}\.js)["']\)\.then\([^)]*MY_TRANSLATIONS\b/;
const MY_TRANSLATIONS_EXPORT_PATTERN = /\bMY_TRANSLATIONS\b/;

const PRECOMPRESS_EXTENSIONS = new Set(['.js', '.mjs', '.css', '.svg', '.json', '.webmanifest']);
const PRECOMPRESS_MIN_BYTES = 1024;

const FONT_PRELOAD_TAG_REGEX = /\r?\n?[ \t]*<link\b(?=[^>]*\brel=["']preload["'])(?=[^>]*\bas=["']font["'])[^>]*>/gi;

const SEO_HEAD_TAG_REGEX =
  /(?:<meta\b[^>]*\b(?:name=["'](?:description|robots|twitter:[^"']+)["']|property=["'](?:og:[^"']+|article:[^"']+)["'])[^>]*>|<link\b[^>]*\brel=["'](?:canonical|alternate|prev|next)["'][^>]*>|<script\b[^>]*\bid=["']app-seo-json-ld["'][^>]*>[\s\S]*?<\/script>)/gi;

const UNUSED_CSP_NONCE_ATTR_REGEX = /\s+(?:nonce|ngCspNonce)=["']__CSP_NONCE__["']/gi;

/**
 * Discovers built hashed critical WOFF2 font URLs under `distBrowserDir`.
 * Prefers variable WOFF2 fonts (`*-wght-normal-*`) when present, otherwise pairs body (`400`)
 * and heading/LCP (`600`) weights.
 * @param {string} distBrowserDir
 */
export function findBuiltCriticalFonts(distBrowserDir) {
  /** @type {string | null} */
  let icons = null;
  /** @type {string | null} */
  let latinVariable = null;
  /** @type {string | null} */
  let latin400 = null;
  /** @type {string | null} */
  let latin600 = null;
  /** @type {string | null} */
  let myanmarVariable = null;
  /** @type {string | null} */
  let myanmar400 = null;
  /** @type {string | null} */
  let myanmar600 = null;

  if (!existsSync(distBrowserDir)) {
    return { icons: null, latin: null, latinHeading: null, myanmar: null, myanmarHeading: null };
  }

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const href = `/${relative(distBrowserDir, fullPath).replaceAll('\\', '/')}`;
        if (!icons && ICONS_FONT_PATTERN.test(entry.name)) {
          icons = href;
        } else if (!latinVariable && LATIN_VARIABLE_FONT_PATTERN.test(entry.name)) {
          latinVariable = href;
        } else if (!latin400 && LATIN_FONT_PATTERN.test(entry.name)) {
          latin400 = href;
        } else if (!latin600 && LATIN_HEADING_FONT_PATTERN.test(entry.name)) {
          latin600 = href;
        } else if (!myanmarVariable && MYANMAR_VARIABLE_FONT_PATTERN.test(entry.name)) {
          myanmarVariable = href;
        } else if (!myanmar400 && MYANMAR_FONT_PATTERN.test(entry.name)) {
          myanmar400 = href;
        } else if (!myanmar600 && MYANMAR_HEADING_FONT_PATTERN.test(entry.name)) {
          myanmar600 = href;
        }
      }
    }
  }

  walk(distBrowserDir);

  return {
    icons,
    latin: latinVariable ?? latin400,
    latinHeading: latinVariable ? null : latin600,
    myanmar: myanmarVariable ?? myanmar400,
    myanmarHeading: myanmarVariable ? null : myanmar600
  };
}

/**
 * Discovers built lazy non-default locale i18n chunks (e.g. `MY_TRANSLATIONS`) under `distBrowserDir`
 * so Myanmar HTML files can include an early `<link rel="modulepreload">`.
 * @param {string} distBrowserDir
 */
export function findBuiltLocaleChunks(distBrowserDir) {
  if (!existsSync(distBrowserDir)) {
    return { myanmarI18n: null };
  }

  const rootEntries = readdirSync(distBrowserDir, { withFileTypes: true }).filter((entry) => entry.isFile());

  for (const entry of rootEntries) {
    if (!MAIN_BUNDLE_PATTERN.test(entry.name)) {
      continue;
    }
    const source = readFileSync(join(distBrowserDir, entry.name), 'utf8');
    const match = MY_TRANSLATIONS_IMPORT_PATTERN.exec(source);
    if (match?.[1] && existsSync(join(distBrowserDir, match[1]))) {
      return { myanmarI18n: `/${match[1]}` };
    }
  }

  for (const entry of rootEntries) {
    if (!JS_CHUNK_PATTERN.test(entry.name)) {
      continue;
    }
    const source = readFileSync(join(distBrowserDir, entry.name), 'utf8');
    if (MY_TRANSLATIONS_EXPORT_PATTERN.test(source)) {
      return { myanmarI18n: `/${entry.name}` };
    }
  }

  return { myanmarI18n: null };
}

/**
 * Finds built hashed critical font assets under `distBrowserDir` (e.g. `media/material-symbols-outlined-<HASH>.woff2`)
 * and returns their root-relative URLs sorted deterministically.
 */
export function findCriticalFontPreloadHrefs(distBrowserDir) {
  const fonts = findBuiltCriticalFonts(distBrowserDir);
  return [
    ...new Set(
      [fonts.icons, fonts.latin, fonts.latinHeading, fonts.myanmar, fonts.myanmarHeading].filter(
        (href) => typeof href === 'string' && href.length > 0
      )
    )
  ].sort();
}

function readHtmlAttr(tag, attrName) {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = regex.exec(tag);
  return match ? (match[1] ?? match[2] ?? '').trim() : null;
}

function isSafePreloadHref(href) {
  if (typeof href !== 'string') {
    return false;
  }
  const trimmed = href.trim();
  if (!trimmed || /[\s"'<>]/.test(trimmed)) {
    return false;
  }
  return (trimmed.startsWith('/') && !trimmed.startsWith('//')) || /^https?:\/\//i.test(trimmed);
}

function inferImageMimeType(href) {
  const cleanPath = (href.split(/[?#]/, 1)[0] ?? '').toLowerCase();
  if (cleanPath.endsWith('.svg')) {
    return 'image/svg+xml';
  }
  if (cleanPath.endsWith('.webp')) {
    return 'image/webp';
  }
  if (cleanPath.endsWith('.avif')) {
    return 'image/avif';
  }
  if (cleanPath.endsWith('.png')) {
    return 'image/png';
  }
  if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  return undefined;
}

function invertMediaQuery(media) {
  const trimmed = media.trim();
  if (/^not\s+/i.test(trimmed)) {
    return trimmed.replace(/^not\s+/i, '').trim();
  }
  return `not all and ${trimmed}`;
}

/**
 * Extracts unique top-toolbar brand logo image preload candidates from rendered HTML
 * (`<picture class="...brand-link__picture...">` or `<img class="...brand-link__logo...">`).
 * @param {string} html
 * @returns {Array<{ href: string, type?: string, media?: string }>}
 */
export function extractTopToolbarLogoPreloads(html) {
  const headCloseIndex = html.search(/<\/head>/i);
  const bodyHtml = headCloseIndex === -1 ? html : html.slice(headCloseIndex);
  /** @type {Array<{ href: string, type?: string, media?: string }>} */
  const results = [];
  const seen = new Set();

  const addCandidate = (href, type, media) => {
    if (!isSafePreloadHref(href)) {
      return;
    }
    const normalizedMedia = typeof media === 'string' && media.trim() ? media.trim() : undefined;
    const key = `${href}|${normalizedMedia ?? ''}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    const resolvedType = (typeof type === 'string' && type.trim()) || inferImageMimeType(href);
    results.push({
      href,
      ...(resolvedType ? { type: resolvedType } : {}),
      ...(normalizedMedia ? { media: normalizedMedia } : {})
    });
  };

  const pictureRegex =
    /<picture\b[^>]*\bclass=(?:"[^"]*\bbrand-link__picture\b[^"]*"|'[^']*\bbrand-link__picture\b[^']*')[^>]*>([\s\S]*?)<\/picture>/gi;
  let matchedPicture = false;
  let pictureMatch;
  while ((pictureMatch = pictureRegex.exec(bodyHtml)) !== null) {
    matchedPicture = true;
    const innerHtml = pictureMatch[1] ?? '';
    const sourceMatch = /<source\b[^>]*>/i.exec(innerHtml);
    const imgMatch = /<img\b[^>]*>/i.exec(innerHtml);

    const sourceSrcset = sourceMatch ? readHtmlAttr(sourceMatch[0], 'srcset') : null;
    const sourceHref = sourceSrcset ? (sourceSrcset.split(',')[0]?.trim().split(/\s+/)[0] ?? null) : null;
    const sourceMedia = sourceMatch ? readHtmlAttr(sourceMatch[0], 'media') : null;
    const sourceType = sourceMatch ? readHtmlAttr(sourceMatch[0], 'type') : null;
    const imgHref = imgMatch ? readHtmlAttr(imgMatch[0], 'src') : null;

    if (sourceHref && sourceMedia) {
      addCandidate(sourceHref, sourceType, sourceMedia);
      if (imgHref && imgHref !== sourceHref) {
        addCandidate(imgHref, undefined, invertMediaQuery(sourceMedia));
      }
    } else if (imgHref) {
      addCandidate(imgHref);
    }
  }

  if (!matchedPicture) {
    const imgRegex = /<img\b[^>]*\bclass=(?:"[^"]*\bbrand-link__logo\b[^"]*"|'[^']*\bbrand-link__logo\b[^']*')[^>]*>/gi;
    let imgMatch;
    while ((imgMatch = imgRegex.exec(bodyHtml)) !== null) {
      addCandidate(readHtmlAttr(imgMatch[0], 'src'));
    }
  }

  return results;
}

function hasImagePreload(headHtml, href) {
  const linkRegex = /<link\b[^>]*>/gi;
  let match;
  while ((match = linkRegex.exec(headHtml)) !== null) {
    const tag = match[0];
    if (
      readHtmlAttr(tag, 'rel')?.toLowerCase() === 'preload' &&
      readHtmlAttr(tag, 'as')?.toLowerCase() === 'image' &&
      readHtmlAttr(tag, 'href') === href
    ) {
      return true;
    }
  }
  return false;
}

function hasModulePreload(headHtml, href) {
  const bare = href.replace(/^\//, '');
  return (
    headHtml.includes(`rel="modulepreload" href="${href}"`) ||
    headHtml.includes(`rel="modulepreload" href="${bare}"`) ||
    headHtml.includes(`rel='modulepreload' href='${href}'`) ||
    headHtml.includes(`rel='modulepreload' href='${bare}'`)
  );
}

/**
 * Optimizes a single HTML document's `<head>` by placing locale-aware critical font preloads
 * directly after `<meta name="viewport">`, hoisting SEO metadata before inlined `<style>` tags,
 * and preloading the active lazy non-default locale i18n chunk on Myanmar pages.
 * Leaves executable inline `<script>` bodies untouched so CSP SHA-256 hashes stay valid.
 * @param {string} html
 * @param {{
 *   fonts: {
 *     icons: string | null,
 *     latin: string | null,
 *     latinHeading?: string | null,
 *     myanmar: string | null,
 *     myanmarHeading?: string | null
 *   },
 *   localeChunks?: { myanmarI18n: string | null },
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

  const rawFontHrefs = isMyanmarDoc
    ? [options.fonts.icons, options.fonts.myanmar, options.fonts.myanmarHeading]
    : [options.fonts.icons, options.fonts.latin, options.fonts.latinHeading];
  const desiredFontHrefs = [...new Set(rawFontHrefs.filter((href) => typeof href === 'string' && href.length > 0))];
  const fontPreloadMarkup = desiredFontHrefs
    .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`)
    .join('');

  const logoPreloadMarkup = extractTopToolbarLogoPreloads(documentHtml)
    .filter((item) => !hasImagePreload(workingHead, item.href))
    .map(
      (item) =>
        `<link rel="preload" href="${item.href}" as="image"${item.type ? ` type="${item.type}"` : ''}${item.media ? ` media="${item.media}"` : ''}>`
    )
    .join('');

  const preloadMarkup = `${fontPreloadMarkup}${logoPreloadMarkup}`;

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

  const myanmarI18nHref = isMyanmarDoc ? options.localeChunks?.myanmarI18n : null;
  if (myanmarI18nHref && !hasModulePreload(workingHead, myanmarI18nHref)) {
    workingHead = `${workingHead}<link rel="modulepreload" href="${myanmarI18nHref}">`;
  }

  return `${documentHtml.slice(0, headStart)}${workingHead}${documentHtml.slice(headCloseIndex)}`;
}

/**
 * Optimizes `<head>` font preloads, locale chunk preloads, and SEO tag order across every built `.html` file in
 * `distBrowserDir` and (when present) `distServerDir/index.server.html` (idempotent).
 * @param {string} distBrowserDir
 * @param {string} [distServerDir]
 * @param {{ stripUnusedCspNoncePlaceholders?: boolean }} [options]
 */
export function optimizeBuiltHtmlHeads(distBrowserDir, distServerDir, options = {}) {
  const fonts = findBuiltCriticalFonts(distBrowserDir);
  const localeChunks = findBuiltLocaleChunks(distBrowserDir);
  const fontHrefs = findCriticalFontPreloadHrefs(distBrowserDir);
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
      localeChunks,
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

  return { fontHrefs, fonts, localeChunks, updatedHtmlFiles };
}

/**
 * Pre-compresses compressible static assets under `distBrowserDir` into `.br` (Brotli quality 11,
 * text mode) and `.gz` (Gzip level 9) sidecar files for SSR Express deployments so static bundles
 * ship at maximum compression ratio with zero per-request compression CPU overhead.
 * @param {string} distBrowserDir
 * @param {{ minBytes?: number }} [options]
 */
export function precompressStaticAssets(distBrowserDir, options = {}) {
  const minBytes = Math.max(0, options.minBytes ?? PRECOMPRESS_MIN_BYTES);
  let brotliCount = 0;
  let gzipCount = 0;

  if (!existsSync(distBrowserDir)) {
    return { brotliCount, gzipCount };
  }

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      const ext = extname(entry.name).toLowerCase();
      if (!PRECOMPRESS_EXTENSIONS.has(ext)) {
        continue;
      }

      const raw = readFileSync(fullPath);
      if (raw.byteLength < minBytes) {
        continue;
      }

      const br = brotliCompressSync(raw, {
        params: {
          [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
          [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
          [zlibConstants.BROTLI_PARAM_SIZE_HINT]: raw.byteLength
        }
      });
      if (br.byteLength < raw.byteLength) {
        writeFileSync(`${fullPath}.br`, br);
        brotliCount += 1;
      }

      const gz = gzipSync(raw, { level: 9 });
      if (gz.byteLength < raw.byteLength) {
        writeFileSync(`${fullPath}.gz`, gz);
        gzipCount += 1;
      }
    }
  }

  walk(distBrowserDir);
  return { brotliCount, gzipCount };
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
      const staticOnly = isStaticOnlyBuild(cliArgs, distServerDir);
      const headResult = optimizeBuiltHtmlHeads(distBrowserDir, staticOnly ? undefined : distServerDir, {
        stripUnusedCspNoncePlaceholders: staticOnly
      });
      if (headResult.updatedHtmlFiles > 0) {
        process.stdout.write(
          `[build-app] Optimized <head> font/locale preloads & SEO tag order in ${headResult.updatedHtmlFiles} HTML file(s).\n`
        );
      }

      if (!staticOnly) {
        const precompressed = precompressStaticAssets(distBrowserDir);
        if (precompressed.brotliCount > 0 || precompressed.gzipCount > 0) {
          process.stdout.write(
            `[build-app] Pre-compressed static assets for SSR (${precompressed.brotliCount} .br, ${precompressed.gzipCount} .gz).\n`
          );
        }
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
