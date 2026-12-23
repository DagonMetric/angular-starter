#!/usr/bin/env node
/**
 * Synchronizes `robots.txt` and `sitemap.xml` URLs with `environment.siteUrl`
 * (or an explicit `--site-url` override).
 *
 * Usage:
 *   node scripts/sync-seo-files.mjs
 *   node scripts/sync-seo-files.mjs --check
 *   node scripts/sync-seo-files.mjs --site-url https://staging.example.com --dir dist/app/browser
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(__dirname, '..');

/**
 * Strips single-line and multi-line comments from TypeScript source while
 * preserving string literals so commented-out examples are ignored.
 * @param {string} source
 * @returns {string}
 */
function stripTsComments(source) {
  return source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) =>
    m.startsWith('//') || m.startsWith('/*') ? '' : m
  );
}

/**
 * Validates and normalizes an HTTP(S) site URL by stripping trailing slashes.
 * @param {string} rawUrl
 * @param {string} [label]
 * @returns {string}
 */
export function normalizeSiteUrl(rawUrl, label = 'siteUrl') {
  const normalized = String(rawUrl ?? '')
    .trim()
    .replace(/\/+$/, '');
  if (!normalized) {
    throw new Error(`${label} must not be empty.`);
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(`Invalid URL for ${label}: "${rawUrl}". Expected an http:// or https:// URL.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid URL protocol for ${label}: "${rawUrl}". Expected http:// or https://.`);
  }

  return normalized;
}

/**
 * Extracts a `siteUrl` literal from a TypeScript environment file.
 * Supports `siteUrl: resolveSiteUrl('...')` and `siteUrl: '...'`.
 * @param {string} filePath
 * @returns {string | null}
 */
export function extractSiteUrlFromEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return null;
  }

  const source = stripTsComments(readFileSync(filePath, 'utf8'));
  const match = /\bsiteUrl\s*:\s*(?:resolveSiteUrl\s*\(\s*)?['"]([^'"]+)['"]/.exec(source);
  if (!match?.[1]) {
    return null;
  }

  return normalizeSiteUrl(match[1], filePath);
}

/**
 * Resolves the default `siteUrl` for a given Angular build configuration
 * (`production`, `development`, `production,static`, `production,ssr`, etc.).
 * @param {string} [rootDir]
 * @param {string} [configuration]
 * @returns {string}
 */
export function resolveEnvironmentSiteUrl(rootDir = DEFAULT_ROOT, configuration = 'production') {
  const configs = String(configuration || 'production')
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  const isDevelopment =
    configs.includes('development') &&
    !configs.some((c) => c === 'production' || c === 'ssr' || c === 'static' || c === 'spa');

  const envDir = join(rootDir, 'src', 'environments');
  const candidateFiles = isDevelopment
    ? [join(envDir, 'environment.development.ts'), join(envDir, 'environment.base.ts')]
    : [join(envDir, 'environment.production.ts'), join(envDir, 'environment.base.ts')];

  for (const filePath of candidateFiles) {
    const extracted = extractSiteUrlFromEnvFile(filePath);
    if (extracted) {
      return extracted;
    }
  }

  throw new Error(
    `Could not resolve siteUrl from environment files (${candidateFiles.map((f) => relative(rootDir, f).replaceAll('\\', '/')).join(', ')}).`
  );
}

/**
 * Replaces the origin of an HTTP(S) URL with `targetSiteUrl`, preserving path, query, and hash.
 * @param {string} rawUrl
 * @param {string} targetSiteUrl
 * @returns {string}
 */
function replaceUrlOrigin(rawUrl, targetSiteUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return rawUrl;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return rawUrl;
  }

  return `${targetSiteUrl}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Rewrites `Sitemap:` URLs in a `robots.txt` document to use `siteUrl`.
 * @param {string} content
 * @param {string} siteUrl
 * @returns {string}
 */
export function rewriteRobotsTxtSiteUrl(content, siteUrl) {
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  return content.replace(
    /^([ \t]*Sitemap:[ \t]*)(https?:\/\/\S+)/gim,
    (_match, prefix, url) => `${prefix}${replaceUrlOrigin(url, normalizedSiteUrl)}`
  );
}

/**
 * Rewrites `<loc>` and `href` URLs in a `sitemap.xml` document to use `siteUrl`.
 * @param {string} content
 * @param {string} siteUrl
 * @returns {string}
 */
export function rewriteSitemapXmlSiteUrl(content, siteUrl) {
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  const withUpdatedLoc = content.replace(
    /(<loc>\s*)(https?:\/\/[^<\s]+)(\s*<\/loc>)/gi,
    (_match, open, url, close) => `${open}${replaceUrlOrigin(url, normalizedSiteUrl)}${close}`
  );
  return withUpdatedLoc.replace(
    /(\bhref\s*=\s*)(["'])(https?:\/\/[^"']+)\2/gi,
    (_match, attr, quote, url) => `${attr}${quote}${replaceUrlOrigin(url, normalizedSiteUrl)}${quote}`
  );
}

/**
 * Synchronizes `robots.txt` and `sitemap.xml` inside `targetDir` (defaults to `public/`)
 * with the resolved or explicitly provided `siteUrl`.
 * @param {string} [rootDir]
 * @param {{
 *   targetDir?: string;
 *   siteUrl?: string;
 *   configuration?: string;
 *   check?: boolean;
 *   dryRun?: boolean;
 * }} [options]
 * @returns {{
 *   inSync: boolean;
 *   siteUrl: string;
 *   updatedFiles: string[];
 *   issues: string[];
 * }}
 */
export function syncSeoFiles(rootDir = DEFAULT_ROOT, options = {}) {
  const targetDir = options.targetDir ?? join(rootDir, 'public');
  const siteUrl = options.siteUrl
    ? normalizeSiteUrl(options.siteUrl)
    : resolveEnvironmentSiteUrl(rootDir, options.configuration);
  const check = Boolean(options.check);
  const dryRun = Boolean(options.dryRun);

  /** @type {string[]} */
  const updatedFiles = [];
  /** @type {string[]} */
  const issues = [];

  const targets = [
    {
      name: 'robots.txt',
      rewrite: rewriteRobotsTxtSiteUrl,
      issueMessage: (relPath) => `${relPath} Sitemap URL does not match siteUrl ('${siteUrl}').`
    },
    {
      name: 'sitemap.xml',
      rewrite: rewriteSitemapXmlSiteUrl,
      issueMessage: (relPath) => `${relPath} URLs do not match siteUrl ('${siteUrl}').`
    }
  ];

  for (const target of targets) {
    const filePath = join(targetDir, target.name);
    if (!existsSync(filePath)) {
      continue;
    }

    const relPath = relative(rootDir, filePath).replaceAll('\\', '/');
    const before = readFileSync(filePath, 'utf8');
    const after = target.rewrite(before, siteUrl);

    if (after !== before) {
      issues.push(target.issueMessage(relPath));
      if (!check && !dryRun) {
        writeFileSync(filePath, after, 'utf8');
      }
      updatedFiles.push(relPath);
    }
  }

  return {
    inSync: issues.length === 0,
    siteUrl,
    updatedFiles,
    issues
  };
}

function parseCliArgs(argv) {
  let check = false;
  let dryRun = false;
  let siteUrl;
  let targetDir;
  let configuration;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') {
      check = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--site-url' && argv[i + 1]) {
      siteUrl = argv[i + 1];
      i += 1;
    } else if (arg === '--dir' && argv[i + 1]) {
      targetDir = resolve(DEFAULT_ROOT, argv[i + 1]);
      i += 1;
    } else if ((arg === '--configuration' || arg === '-c') && argv[i + 1]) {
      configuration = argv[i + 1];
      i += 1;
    }
  }

  return { check, dryRun, siteUrl, targetDir, configuration };
}

function runCli() {
  const options = parseCliArgs(process.argv.slice(2));
  const result = syncSeoFiles(DEFAULT_ROOT, options);

  if (options.check && !result.inSync) {
    for (const issue of result.issues) {
      process.stderr.write(`[sync-seo-files] ${issue}\n`);
    }
    process.stderr.write(
      '[sync-seo-files] Run "npm run sync:seo-files" to synchronize public/robots.txt and public/sitemap.xml.\n'
    );
    process.exit(1);
  }

  if (result.updatedFiles.length === 0) {
    process.stdout.write(`[sync-seo-files] SEO files are up to date (${result.siteUrl}).\n`);
  } else {
    const verb = options.dryRun ? 'Would update' : 'Updated';
    process.stdout.write(
      `[sync-seo-files] ${verb} ${result.updatedFiles.join(', ')} with siteUrl ${result.siteUrl}.\n`
    );
  }
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  try {
    runCli();
  } catch (error) {
    process.stderr.write(`[sync-seo-files] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
