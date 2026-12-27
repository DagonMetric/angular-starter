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
 * Extracts UTC date (`YYYY-MM-DD`) from `releaseDate` in `src/environments/environment.base.ts`.
 * @param {string} [rootDir]
 * @returns {string | null}
 */
export function resolveReleaseLastModDate(rootDir = DEFAULT_ROOT) {
  const envBasePath = join(rootDir, 'src', 'environments', 'environment.base.ts');
  if (!existsSync(envBasePath)) {
    return null;
  }

  const source = stripTsComments(readFileSync(envBasePath, 'utf8'));
  const match = /\breleaseDate\s*:\s*['"](\d{4}-\d{2}-\d{2})T/.exec(source);
  return match?.[1] ?? null;
}

/**
 * Extracts indexable route paths from `src/app/app.routes.server.ts`
 * (excluding wildcard `**`, `404`, and parameterized `:param` routes).
 * @param {string} [rootDir]
 * @returns {string[]}
 */
export function extractIndexableServerRoutePaths(rootDir = DEFAULT_ROOT) {
  const serverRoutesPath = join(rootDir, 'src', 'app', 'app.routes.server.ts');
  if (!existsSync(serverRoutesPath)) {
    return [];
  }

  const source = stripTsComments(readFileSync(serverRoutesPath, 'utf8'));
  /** @type {string[]} */
  const paths = [];

  for (const match of source.matchAll(/\bpath\s*:\s*['"]([^'"]*)['"]/g)) {
    const rawPath = match[1].trim();
    if (rawPath.includes('*') || rawPath.includes(':') || rawPath === '404' || rawPath.endsWith('/404')) {
      continue;
    }

    const normalized = rawPath ? `/${rawPath.replace(/^\/+|\/+$/g, '')}` : '/';
    paths.push(normalized);
  }

  return [...new Set(paths)].sort();
}

export const PRESERVE_LASTMOD_MARKER = 'sync-seo-files:preserve-lastmod';

/**
 * Updates or inserts `<lastmod>YYYY-MM-DD</lastmod>` directly after `<loc>...</loc>`
 * inside every `<url>` entry of `sitemap.xml`, unless the document opts into externally
 * managed per-URL `<lastmod>` timestamps via `<!-- sync-seo-files:preserve-lastmod -->`.
 * @param {string} content
 * @param {string | null | undefined} lastModDate
 * @returns {string}
 */
export function syncSitemapLastMod(content, lastModDate) {
  if (!lastModDate || !/^\d{4}-\d{2}-\d{2}$/.test(lastModDate) || content.includes(PRESERVE_LASTMOD_MARKER)) {
    return content;
  }

  return content.replace(/<url>([\s\S]*?)<\/url>/gi, (block) => {
    if (/<lastmod>[^<]*<\/lastmod>/i.test(block)) {
      return block.replace(/<lastmod>[^<]*<\/lastmod>/i, `<lastmod>${lastModDate}</lastmod>`);
    }
    return block.replace(/([ \t]*)(<loc>[^<]*<\/loc>)/i, `$1$2\n$1<lastmod>${lastModDate}</lastmod>`);
  });
}

/**
 * Extracts normalized pathname entries from `<loc>` elements in `sitemap.xml`.
 * @param {string} content
 * @returns {Set<string>}
 */
export function extractSitemapPaths(content) {
  /** @type {Set<string>} */
  const paths = new Set();
  for (const match of content.matchAll(/<loc>\s*(https?:\/\/[^<\s]+)\s*<\/loc>/gi)) {
    try {
      const parsed = new URL(match[1]);
      const normalized = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
      paths.add(normalized);
    } catch {
      // Ignore malformed URLs
    }
  }
  return paths;
}

/**
 * Synchronizes `robots.txt` and `sitemap.xml` inside `targetDir` (defaults to `public/`)
 * with the resolved or explicitly provided `siteUrl` and optional `<lastmod>` date,
 * and checks that all indexable routes in `app.routes.server.ts` exist in `sitemap.xml`.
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
  const lastModDate = resolveReleaseLastModDate(rootDir);
  const indexableRoutes = extractIndexableServerRoutePaths(rootDir);
  const check = Boolean(options.check);
  const dryRun = Boolean(options.dryRun);

  /** @type {string[]} */
  const updatedFiles = [];
  /** @type {string[]} */
  const issues = [];

  const targets = [
    {
      name: 'robots.txt',
      rewrite: (content) => rewriteRobotsTxtSiteUrl(content, siteUrl),
      issueMessage: (relPath) => `${relPath} Sitemap URL does not match siteUrl ('${siteUrl}').`
    },
    {
      name: 'sitemap.xml',
      rewrite: (content) => syncSitemapLastMod(rewriteSitemapXmlSiteUrl(content, siteUrl), lastModDate),
      issueMessage: (relPath) => `${relPath} URLs or <lastmod> are out of sync with siteUrl ('${siteUrl}').`
    }
  ];

  for (const target of targets) {
    const filePath = join(targetDir, target.name);
    if (!existsSync(filePath)) {
      continue;
    }

    const relPath = relative(rootDir, filePath).replaceAll('\\', '/');
    const before = readFileSync(filePath, 'utf8');
    const after = target.rewrite(before);

    if (after !== before) {
      issues.push(target.issueMessage(relPath));
      if (!check && !dryRun) {
        writeFileSync(filePath, after, 'utf8');
      }
      updatedFiles.push(relPath);
    }

    if (target.name === 'sitemap.xml' && indexableRoutes.length > 0) {
      const sitemapPaths = extractSitemapPaths(check || dryRun ? before : after);
      for (const routePath of indexableRoutes) {
        if (!sitemapPaths.has(routePath)) {
          issues.push(`${relPath} is missing indexable route "${routePath}" defined in src/app/app.routes.server.ts.`);
        }
      }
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
