#!/usr/bin/env node
/**
 * Build wrapper around `ng build` that forwards optional build-time environment
 * variables (such as `ALLOW_SEARCH_INDEXING` and `SITE_URL`) via Angular CLI
 * `--define` flags without mutating tracked files in Git.
 */

import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

function hasExplicitDefine(args, key) {
  const prefix = `${key}=`;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--define' && typeof args[i + 1] === 'string' && args[i + 1].startsWith(prefix)) {
      return true;
    }
    if (arg.startsWith(`--define=${prefix}`)) {
      return true;
    }
  }
  return false;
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

function runCli() {
  const ngBin = join(ROOT, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  const args = buildNgBuildArgs(process.argv.slice(2), process.env);
  const result = spawnSync(process.execPath, [ngBin, ...args], {
    cwd: ROOT,
    stdio: 'inherit'
  });

  if (result.error) {
    throw result.error;
  }

  process.exit(result.status ?? 1);
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  runCli();
}
