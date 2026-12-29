#!/usr/bin/env node
/**
 * Synchronizes active analytics provider imports, logger provider config, and root provider
 * calls in `src/app/app.config.ts` based on `src/environments/environment.production.ts`
 * (falling back to `src/environments/environment.base.ts`).
 *
 * - When `gtagMeasurementId` is configured (and `firebaseConfig` is null), uncomments gtag
 *   and comments out Firebase Analytics so unused Firebase SDK code is excluded from bundles.
 * - When `firebaseConfig` is configured (and `gtagMeasurementId` is null), uncomments Firebase
 *   Analytics and comments out gtag so unused gtag code is excluded from bundles.
 * - When neither is configured, comments out both cleanly.
 *
 * Usage:
 *   node scripts/sync-analytics.mjs
 *   node scripts/sync-analytics.mjs --check
 *   node scripts/sync-analytics.mjs --dry-run
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');

function stripTsComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Detects whether GA4 (`gtagMeasurementId`) and/or Firebase Analytics (`firebaseConfig`)
 * are actively configured in `src/environments/environment.production.ts` (falling back to
 * `environment.base.ts`).
 */
export function detectAnalyticsProviders(rootDir = ROOT) {
  const prodPath = join(rootDir, 'src', 'environments', 'environment.production.ts');
  const basePath = join(rootDir, 'src', 'environments', 'environment.base.ts');
  const targetPath = existsSync(prodPath) ? prodPath : basePath;

  if (!existsSync(targetPath)) {
    return { enableGtag: false, enableFirebase: false };
  }

  const clean = stripTsComments(readFileSync(targetPath, 'utf8'));
  const gtagMatch = /\bgtagMeasurementId\s*:\s*['"]([^'"]+)['"]/.exec(clean);
  const enableGtag = Boolean(gtagMatch?.[1]?.trim());

  const firebaseBlockMatch = /\bfirebaseConfig\s*:\s*\{([\s\S]*?)\}/.exec(clean);
  const firebaseBlock = firebaseBlockMatch?.[1] ?? '';
  const hasApiKey = /\bapiKey\s*:\s*['"][^'"]+['"]/.test(firebaseBlock);
  const hasAppId = /\bappId\s*:\s*['"][^'"]+['"]/.test(firebaseBlock);
  const hasMeasurementId = /\bmeasurementId\s*:\s*['"][^'"]+['"]/.test(firebaseBlock);
  const enableFirebase = Boolean(hasApiKey && hasAppId && hasMeasurementId);

  return { enableGtag, enableFirebase };
}

function toggleSingleLine(source, regex, enabled) {
  return source.replace(regex, (_match, indent, _comment, code) =>
    enabled ? `${indent}${code}` : `${indent}// ${code}`
  );
}

function toggleLoggerProviderBlock(source, sinkNameConst, enabled, withTrailingComma) {
  const blockRegex = new RegExp(
    `^([ \\t]*)(?:\\/\\/[ \\t]*)?(\\[${sinkNameConst}\\]: \\{\\r?\\n` +
      `[ \\t]*(?:\\/\\/[ \\t]*)?minLevel: [^\\r\\n]+\\r?\\n` +
      `[ \\t]*(?:\\/\\/[ \\t]*)?trackEvents: [^\\r\\n]+\\r?\\n` +
      `[ \\t]*(?:\\/\\/[ \\t]*)?trackPageViews: [^\\r\\n]+\\r?\\n` +
      `[ \\t]*(?:\\/\\/[ \\t]*)?\\}),?`,
    'm'
  );

  return source.replace(blockRegex, (match, indent) => {
    const lines = match.split(/\r?\n/).map((line) => line.replace(/^[ \t]*(?:\/\/[ \t]*)?/, ''));
    const lastIdx = lines.length - 1;
    lines[lastIdx] = lines[lastIdx].replace(/,?$/, withTrailingComma ? ',' : '');

    return lines
      .map((line, index) => {
        const lineIndent = index === 0 || index === lastIdx ? indent : `${indent}  `;
        return enabled ? `${lineIndent}${line}` : `${indent}// ${index === 0 || index === lastIdx ? '' : '  '}${line}`;
      })
      .join('\n');
  });
}

/**
 * Rewrites analytics provider imports, LOGGER_CONFIG provider blocks, and root provider
 * calls in `appConfigSource` so only the enabled provider(s) are active and disabled ones
 * are cleanly commented out.
 */
export function transformAppConfigAnalytics(appConfigSource, { enableGtag, enableFirebase }) {
  let next = appConfigSource.replace(/\r\n/g, '\n');

  // 1. Adapter imports
  next = toggleSingleLine(
    next,
    /^([ \t]*)(\/\/[ \t]*)?(import \{ provideFirebaseAnalytics \} from '@core\/analytics\/firebase-analytics\.adapter';)$/m,
    enableFirebase
  );
  next = toggleSingleLine(
    next,
    /^([ \t]*)(\/\/[ \t]*)?(import \{ provideGtagAnalytics \} from '@core\/analytics\/gtag\.adapter';)$/m,
    enableGtag
  );

  // 2. Sink name imports
  next = toggleSingleLine(
    next,
    /^([ \t]*)(\/\/[ \t]*)?(import \{ FIREBASE_ANALYTICS_LOG_SINK_NAME \} from '@core\/services\/logger\/providers\/firebase-analytics-logger\.sink';)$/m,
    enableFirebase
  );
  next = toggleSingleLine(
    next,
    /^([ \t]*)(\/\/[ \t]*)?(import \{ GTAG_LOG_SINK_NAME \} from '@core\/services\/logger\/providers\/gtag-logger\.sink';)$/m,
    enableGtag
  );

  // 3. LOGGER_CONFIG.providers blocks
  next = toggleLoggerProviderBlock(next, 'GTAG_LOG_SINK_NAME', enableGtag, enableGtag && enableFirebase);
  next = toggleLoggerProviderBlock(next, 'FIREBASE_ANALYTICS_LOG_SINK_NAME', enableFirebase, false);

  // 4. Root provider calls
  next = toggleSingleLine(
    next,
    /^([ \t]*)(\/\/[ \t]*)?(provideGtagAnalytics\(environment\.gtagMeasurementId\),)$/m,
    enableGtag
  );
  next = toggleSingleLine(
    next,
    /^([ \t]*)(\/\/[ \t]*)?(provideFirebaseAnalytics\(environment\.firebaseConfig\),)$/m,
    enableFirebase
  );

  return next;
}

export function formatAnalyticsMode({ enableGtag, enableFirebase }) {
  if (enableGtag && enableFirebase) {
    return 'gtag+firebase';
  }
  if (enableFirebase) {
    return 'firebase';
  }
  if (enableGtag) {
    return 'gtag';
  }
  return 'none';
}

export function syncAnalyticsProviders(rootDir = ROOT, options = {}) {
  const { check = false, dryRun = false } = options;
  const appConfigPath = join(rootDir, 'src', 'app', 'app.config.ts');
  const flags = detectAnalyticsProviders(rootDir);
  const mode = formatAnalyticsMode(flags);

  if (!existsSync(appConfigPath)) {
    return { inSync: true, updated: false, mode, flags, issues: [] };
  }

  const current = readFileSync(appConfigPath, 'utf8');
  const normalizedCurrent = current.replace(/\r\n/g, '\n');
  const expected = transformAppConfigAnalytics(normalizedCurrent, flags);

  if (expected === normalizedCurrent) {
    return { inSync: true, updated: false, mode, flags, issues: [] };
  }

  if (check) {
    return {
      inSync: false,
      updated: false,
      mode,
      flags,
      issues: [
        `src/app/app.config.ts analytics providers are out of sync with environment.production.ts (expected: ${mode}).`
      ]
    };
  }

  if (!dryRun) {
    writeFileSync(appConfigPath, expected, 'utf8');
  }

  return { inSync: true, updated: true, mode, flags, issues: [] };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const check = args.has('--check');
  const dryRun = args.has('--dry-run');

  const result = syncAnalyticsProviders(ROOT, { check, dryRun });

  if (check) {
    if (!result.inSync) {
      for (const issue of result.issues) {
        process.stderr.write(`[sync-analytics] ${issue}\n`);
      }
      process.stderr.write('[sync-analytics] Run "npm run sync:analytics" to synchronize src/app/app.config.ts.\n');
      process.exit(1);
    }
    process.stdout.write(`[sync-analytics] OK (${result.mode}).\n`);
    return;
  }

  if (!result.updated) {
    process.stdout.write(`[sync-analytics] Up to date (${result.mode}).\n`);
    return;
  }

  const prefix = dryRun ? '[sync-analytics] (dry-run)' : '[sync-analytics]';
  process.stdout.write(`${prefix} Updated src/app/app.config.ts (${result.mode}).\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`[sync-analytics] ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
