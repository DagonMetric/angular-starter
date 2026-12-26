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

const CRITICAL_FONT_PRELOAD_PATTERNS = [
  /^material-symbols-outlined-[0-9A-Za-z_-]{8}\.woff2$/,
  /^inter-latin-400-normal-[0-9A-Za-z_-]{8}\.woff2$/
];

/**
 * Finds built hashed critical font assets under `distBrowserDir` (e.g. `media/material-symbols-outlined-<HASH>.woff2`)
 * and returns their root-relative URLs sorted deterministically.
 */
export function findCriticalFontPreloadHrefs(distBrowserDir) {
  if (!existsSync(distBrowserDir)) {
    return [];
  }

  /** @type {string[]} */
  const matched = [];

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && CRITICAL_FONT_PRELOAD_PATTERNS.some((pattern) => pattern.test(entry.name))) {
        const relPath = relative(distBrowserDir, fullPath).replaceAll('\\', '/');
        matched.push(`/${relPath}`);
      }
    }
  }

  walk(distBrowserDir);
  return [...new Set(matched)].sort();
}

/**
 * Injects `<link rel="preload" as="font" type="font/woff2" crossorigin>` tags for
 * built hashed critical fonts into every built `.html` file in `distBrowserDir`
 * (idempotent; skips files that already contain the preload href).
 */
export function injectCriticalFontPreloads(distBrowserDir) {
  const fontHrefs = findCriticalFontPreloadHrefs(distBrowserDir);
  if (fontHrefs.length === 0) {
    return { fontHrefs: [], updatedHtmlFiles: 0 };
  }

  let updatedHtmlFiles = 0;

  function walkHtml(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walkHtml(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
        const html = readFileSync(fullPath, 'utf8');
        const missingLinks = fontHrefs
          .filter((href) => !html.includes(`href="${href}"`))
          .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`);

        if (missingLinks.length === 0) {
          continue;
        }

        const headCloseIndex = html.indexOf('</head>');
        if (headCloseIndex === -1) {
          continue;
        }

        const updated = `${html.slice(0, headCloseIndex)}${missingLinks.join('')}${html.slice(headCloseIndex)}`;
        writeFileSync(fullPath, updated, 'utf8');
        updatedHtmlFiles += 1;
      }
    }
  }

  walkHtml(distBrowserDir);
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

      const preloadResult = injectCriticalFontPreloads(distBrowserDir);
      if (preloadResult.updatedHtmlFiles > 0) {
        process.stdout.write(
          `[build-app] Injected ${preloadResult.fontHrefs.length} critical font preload(s) into ${preloadResult.updatedHtmlFiles} HTML file(s).\n`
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
