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

/**
 * Replaces `'sha256-...'` tokens inside the `script-src` directive of a CSP header string
 * while preserving all other directives and tokens (such as `'self'` and allowlisted origins).
 */
export function updateCspScriptSrcHashes(cspValue, hashes) {
  const directives = cspValue
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);

  let foundScriptSrc = false;

  const updatedDirectives = directives.map((directive) => {
    const tokens = directive.split(/\s+/).filter(Boolean);
    if (tokens[0]?.toLowerCase() !== 'script-src') {
      return directive;
    }

    foundScriptSrc = true;
    const preserved = tokens.slice(1).filter((token) => !SHA256_TOKEN_REGEX.test(token));
    const uniqueHashes = [...new Set(hashes)].sort();
    return ['script-src', ...preserved, ...uniqueHashes].join(' ');
  });

  if (!foundScriptSrc) {
    throw new Error('Content-Security-Policy header is missing a script-src directive.');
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
  const updatedCsp = updateCspScriptSrcHashes(currentCsp, hashes);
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
