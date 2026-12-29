#!/usr/bin/env node
/**
 * Synchronizes SHA-256 hashes of Angular's prerendered inline scripts
 * (such as Hydration Event Replay bootstrap scripts) into `firebase.json`'s
 * `Content-Security-Policy` `script-src` directive for Classic Firebase Hosting.
 *
 * Usage:
 *   node scripts/sync-firebase-csp.mjs
 *   node scripts/sync-firebase-csp.mjs --check
 *   node scripts/sync-firebase-csp.mjs --dist dist/app/browser --config firebase.json
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');

const DEFAULT_DIST_DIR = join(ROOT, 'dist', 'app', 'browser');
const DEFAULT_FIREBASE_JSON_PATH = join(ROOT, 'firebase.json');

const EXECUTABLE_SCRIPT_TYPES = new Set([
  '',
  'module',
  'text/javascript',
  'application/javascript',
  'text/ecmascript',
  'application/ecmascript',
  'text/jscript'
]);

const SCRIPT_TAG_REGEX = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const SRC_ATTR_REGEX = /\bsrc\s*=/i;
const TYPE_ATTR_REGEX = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;
const SHA256_TOKEN_REGEX = /^'sha256-[A-Za-z0-9+/=]+'$/;

/**
 * Returns true when a `<script>` element's attribute string represents an executable
 * inline JavaScript block (no `src` attribute and an executable MIME/module `type`).
 */
export function isExecutableInlineScript(attrs) {
  if (SRC_ATTR_REGEX.test(attrs)) {
    return false;
  }

  const typeMatch = attrs.match(TYPE_ATTR_REGEX);
  if (!typeMatch) {
    return true;
  }

  const rawType = (typeMatch[1] ?? typeMatch[2] ?? typeMatch[3] ?? '').split(';')[0].trim().toLowerCase();
  return EXECUTABLE_SCRIPT_TYPES.has(rawType);
}

/**
 * Computes the CSP `'sha256-...'` hash token for an inline script body.
 * Normalizes CRLF/CR to LF per the HTML parser specification.
 */
export function hashInlineScript(body) {
  const normalized = body.replace(/\r\n?/g, '\n');
  const digest = createHash('sha256').update(normalized, 'utf8').digest('base64');
  return `'sha256-${digest}'`;
}

/**
 * Extracts unique sorted `'sha256-...'` tokens for all executable inline `<script>` blocks in HTML.
 */
export function extractInlineScriptHashesFromHtml(html) {
  const hashes = new Set();

  for (const match of html.matchAll(SCRIPT_TAG_REGEX)) {
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';

    if (!body || !isExecutableInlineScript(attrs)) {
      continue;
    }

    hashes.add(hashInlineScript(body));
  }

  return [...hashes].sort();
}

/**
 * Recursively collects unique sorted `'sha256-...'` tokens across all `.html` files in `distDir`.
 */
export function collectInlineScriptHashes(distDir = DEFAULT_DIST_DIR) {
  if (!existsSync(distDir)) {
    throw new Error(`Static build output directory not found: ${distDir}`);
  }

  const hashes = new Set();

  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
        const html = readFileSync(fullPath, 'utf8');
        for (const hash of extractInlineScriptHashesFromHtml(html)) {
          hashes.add(hash);
        }
      }
    }
  }

  walk(distDir);
  return [...hashes].sort();
}

const ANALYTICS_SCRIPT_ORIGINS = new Set(['https://www.googletagmanager.com']);
const ANALYTICS_IMG_ORIGINS = new Set(['https://*.google-analytics.com', 'https://*.googletagmanager.com']);
const ANALYTICS_CONNECT_ORIGINS = new Set([
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com',
  'https://firebaseinstallations.googleapis.com',
  'https://firebase.googleapis.com'
]);

export const DEFAULT_TRUSTED_TYPES_POLICIES = [
  'angular',
  'angular#bundler',
  'angular#components',
  'app#seo-json-ld',
  'app#gtag',
  'firebase-js-sdk-policy',
  'goog#html'
];

function stripTsComments(source) {
  return source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) =>
    m.startsWith('//') || m.startsWith('/*') ? '' : m
  );
}

/**
 * Detects whether GA4 (`gtagMeasurementId`) and/or Firebase Analytics (`firebaseConfig`)
 * are enabled in `src/environments/environment.production.ts`.
 */
export function detectProductionAnalyticsFlags(rootDir = ROOT) {
  const prodEnvPath = join(rootDir, 'src', 'environments', 'environment.production.ts');
  if (!existsSync(prodEnvPath)) {
    return null;
  }

  const clean = stripTsComments(readFileSync(prodEnvPath, 'utf8'));
  const gtagMatch = /\bgtagMeasurementId\s*:\s*['"]([^'"]+)['"]/.exec(clean);
  const enableGtag = Boolean(gtagMatch?.[1]?.trim());

  const firebaseBlockMatch = /\bfirebaseConfig\s*:\s*\{([\s\S]*?)\}/.exec(clean);
  let enableFirebaseAnalytics = false;
  if (firebaseBlockMatch?.[1]) {
    const body = firebaseBlockMatch[1];
    const hasApiKey = /\bapiKey\s*:\s*['"][^'"]+['"]/.test(body);
    const hasAppId = /\bappId\s*:\s*['"][^'"]+['"]/.test(body);
    const hasMeasurementId = /\bmeasurementId\s*:\s*['"][^'"]+['"]/.test(body);
    enableFirebaseAnalytics = hasApiKey && hasAppId && hasMeasurementId;
  }

  return { enableGtag, enableFirebaseAnalytics };
}

/**
 * Replaces `'sha256-...'` tokens inside `script-src`, optionally synchronizes
 * Google/Firebase Analytics allowlist origins across `script-src`, `img-src`, and `connect-src`,
 * and optionally ensures Trusted Types directives (`trusted-types` + `require-trusted-types-for 'script'`).
 */
export function updateCspScriptSrcHashes(cspValue, hashes, analyticsFlags = null, options = {}) {
  const directives = cspValue
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);

  let foundScriptSrc = false;
  let foundTrustedTypes = false;
  let foundRequireTrustedTypes = false;

  const needsGoogleAnalytics = analyticsFlags
    ? Boolean(analyticsFlags.enableGtag || analyticsFlags.enableFirebaseAnalytics)
    : null;
  const needsFirebase = analyticsFlags ? Boolean(analyticsFlags.enableFirebaseAnalytics) : null;
  const trustedTypesEnabled = options.trustedTypes;
  const trustedTypesPolicies =
    Array.isArray(options.trustedTypesPolicies) && options.trustedTypesPolicies.length > 0
      ? options.trustedTypesPolicies
      : DEFAULT_TRUSTED_TYPES_POLICIES;

  const updatedDirectives = directives.map((directive) => {
    const tokens = directive.split(/\s+/).filter(Boolean);
    const name = tokens[0]?.toLowerCase();

    if (name === 'script-src') {
      foundScriptSrc = true;
      let preserved = tokens.slice(1).filter((token) => !SHA256_TOKEN_REGEX.test(token));
      if (needsGoogleAnalytics !== null) {
        preserved = preserved.filter((token) => !ANALYTICS_SCRIPT_ORIGINS.has(token));
        if (needsGoogleAnalytics) {
          preserved.push('https://www.googletagmanager.com');
        }
      }
      const uniqueHashes = [...new Set(hashes)].sort();
      return ['script-src', ...preserved, ...uniqueHashes].join(' ');
    }

    if (name === 'img-src' && needsGoogleAnalytics !== null) {
      const preserved = tokens.slice(1).filter((token) => !ANALYTICS_IMG_ORIGINS.has(token));
      if (needsGoogleAnalytics) {
        preserved.push('https://*.google-analytics.com', 'https://*.googletagmanager.com');
      }
      return ['img-src', ...preserved].join(' ');
    }

    if (name === 'connect-src' && needsGoogleAnalytics !== null) {
      const preserved = tokens.slice(1).filter((token) => !ANALYTICS_CONNECT_ORIGINS.has(token));
      if (needsGoogleAnalytics) {
        preserved.push(
          'https://*.google-analytics.com',
          'https://*.analytics.google.com',
          'https://*.googletagmanager.com'
        );
      }
      if (needsFirebase) {
        preserved.push('https://firebaseinstallations.googleapis.com', 'https://firebase.googleapis.com');
      }
      return ['connect-src', ...preserved].join(' ');
    }

    if (name === 'trusted-types') {
      foundTrustedTypes = true;
      const mergedPolicies = [...new Set([...tokens.slice(1), ...trustedTypesPolicies])];
      return ['trusted-types', ...mergedPolicies].join(' ');
    }

    if (name === 'require-trusted-types-for') {
      foundRequireTrustedTypes = true;
    }

    return directive;
  });

  if (!foundScriptSrc) {
    throw new Error('Content-Security-Policy header is missing a script-src directive.');
  }

  if (trustedTypesEnabled === true) {
    const upgradeIdx = updatedDirectives.findIndex((d) => d.toLowerCase() === 'upgrade-insecure-requests');
    const insertions = [];
    if (!foundTrustedTypes) {
      insertions.push(`trusted-types ${trustedTypesPolicies.join(' ')}`);
    }
    if (!foundRequireTrustedTypes) {
      insertions.push("require-trusted-types-for 'script'");
    }
    if (insertions.length > 0) {
      if (upgradeIdx !== -1) {
        updatedDirectives.splice(upgradeIdx, 0, ...insertions);
      } else {
        updatedDirectives.push(...insertions);
      }
    }
  }

  return updatedDirectives.join('; ');
}

/**
 * Synchronizes `firebase.json`'s `Content-Security-Policy` header with inline script hashes
 * found in `distDir`. Preserves surrounding `firebase.json` formatting.
 */
export function syncFirebaseCsp(options = {}) {
  const distDir = options.distDir ?? DEFAULT_DIST_DIR;
  const firebaseJsonPath = options.firebaseJsonPath ?? DEFAULT_FIREBASE_JSON_PATH;
  const check = Boolean(options.check);

  if (!existsSync(firebaseJsonPath)) {
    throw new Error(`firebase.json not found: ${firebaseJsonPath}`);
  }

  const hashes = collectInlineScriptHashes(distDir);
  const analyticsFlags =
    options.analyticsFlags !== undefined
      ? options.analyticsFlags
      : detectProductionAnalyticsFlags(dirname(firebaseJsonPath));
  const rawFirebaseJson = readFileSync(firebaseJsonPath, 'utf8');
  const parsed = JSON.parse(rawFirebaseJson);

  const headerRules = parsed?.hosting?.headers;
  if (!Array.isArray(headerRules)) {
    throw new Error('firebase.json is missing hosting.headers array.');
  }

  const catchAllRule = headerRules.find((rule) => rule?.source === '**' && Array.isArray(rule?.headers));
  const cspHeader = catchAllRule?.headers.find(
    (header) => typeof header?.key === 'string' && header.key.toLowerCase() === 'content-security-policy'
  );

  if (!cspHeader || typeof cspHeader.value !== 'string') {
    throw new Error('firebase.json is missing a Content-Security-Policy header under hosting.headers (source: "**").');
  }

  const currentCsp = cspHeader.value;
  const updatedCsp = updateCspScriptSrcHashes(currentCsp, hashes, analyticsFlags, {
    trustedTypes: options.trustedTypes,
    trustedTypesPolicies: options.trustedTypesPolicies
  });
  const changed = currentCsp !== updatedCsp;

  if (changed && !check) {
    const currentSerialized = JSON.stringify(currentCsp);
    const updatedSerialized = JSON.stringify(updatedCsp);
    const updatedFileContent = rawFirebaseJson.replace(currentSerialized, () => updatedSerialized);

    if (updatedFileContent === rawFirebaseJson) {
      throw new Error('Failed to update Content-Security-Policy value in firebase.json.');
    }

    writeFileSync(firebaseJsonPath, updatedFileContent, 'utf8');
  }

  return {
    changed,
    hashes,
    currentCsp,
    updatedCsp
  };
}

function parseCliArgs(argv) {
  let check = false;
  let distDir = DEFAULT_DIST_DIR;
  let firebaseJsonPath = DEFAULT_FIREBASE_JSON_PATH;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') {
      check = true;
    } else if (arg === '--dist' && argv[i + 1]) {
      distDir = resolve(ROOT, argv[i + 1]);
      i += 1;
    } else if (arg === '--config' && argv[i + 1]) {
      firebaseJsonPath = resolve(ROOT, argv[i + 1]);
      i += 1;
    }
  }

  return { check, distDir, firebaseJsonPath };
}

function runCli() {
  const options = parseCliArgs(process.argv.slice(2));
  const result = syncFirebaseCsp(options);

  if (options.check && result.changed) {
    process.stderr.write(
      `[sync-firebase-csp] firebase.json Content-Security-Policy script-src hashes are out of date. Run "npm run sync:firebase-csp" after building static output.\n`
    );
    process.exit(1);
  }

  const status = result.changed ? 'updated' : 'up to date';
  process.stdout.write(
    `[sync-firebase-csp] firebase.json CSP ${status} (${result.hashes.length} inline script hash${result.hashes.length === 1 ? '' : 'es'}).\n`
  );
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  try {
    runCli();
  } catch (error) {
    process.stderr.write(`[sync-firebase-csp] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
