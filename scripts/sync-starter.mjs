import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const CONFIG_FILE_NAME = 'starter-sync.config.json';
export const LOCK_FILE_NAME = 'starter-sync.lock.json';

/**
 * @typedef {object} StarterSyncConfig
 * @property {string} remote
 * @property {string} repository
 * @property {string} ref
 * @property {string[]} include
 * @property {string[]} exclude
 * @property {string[]} hybridReview
 */

/**
 * @typedef {object} StarterSyncLock
 * @property {number} version
 * @property {string} repository
 * @property {string} ref
 * @property {string} commit
 * @property {string} syncedAt
 * @property {Record<string, string>} files
 */

/**
 * Normalizes a relative POSIX path without leading `./` or trailing `/`.
 * @param {string} rawPath
 * @returns {string}
 */
export function normalizeRelPath(rawPath) {
  return rawPath
    .replaceAll('\\', '/')
    .replace(/^\.\/+/, '')
    .replace(/\/+$/, '');
}

/**
 * Computes a SHA-256 hex digest for a Buffer.
 * @param {Buffer} buffer
 * @returns {string}
 */
export function sha256Buffer(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Checks whether a relative POSIX path matches any entry in `patterns`
 * (exact match or directory prefix match).
 * @param {string} relPath
 * @param {string[]} patterns
 * @returns {boolean}
 */
export function matchesPathList(relPath, patterns) {
  const normalized = normalizeRelPath(relPath);
  for (const rawPattern of patterns) {
    const pattern = normalizeRelPath(rawPattern);
    if (!pattern) {
      continue;
    }
    if (normalized === pattern || normalized.startsWith(`${pattern}/`)) {
      return true;
    }
  }
  return false;
}

/**
 * Reads and validates `starter-sync.config.json`.
 * @param {string} rootDir
 * @returns {StarterSyncConfig}
 */
export function loadSyncConfig(rootDir) {
  const configPath = join(rootDir, CONFIG_FILE_NAME);
  if (!existsSync(configPath)) {
    throw new Error(`Missing ${CONFIG_FILE_NAME} in ${rootDir}.`);
  }

  const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
  const remote = typeof parsed.remote === 'string' && parsed.remote.trim() ? parsed.remote.trim() : 'starter';
  const repository = typeof parsed.repository === 'string' ? parsed.repository.trim() : '';
  const ref = typeof parsed.ref === 'string' && parsed.ref.trim() ? parsed.ref.trim() : 'main';
  const include = Array.isArray(parsed.include) ? parsed.include.map((p) => normalizeRelPath(String(p))) : [];
  const exclude = Array.isArray(parsed.exclude) ? parsed.exclude.map((p) => normalizeRelPath(String(p))) : [];
  const hybridReview = Array.isArray(parsed.hybridReview)
    ? parsed.hybridReview.map((p) => normalizeRelPath(String(p)))
    : [];

  if (!repository) {
    throw new Error(`${CONFIG_FILE_NAME} must define a non-empty "repository" string.`);
  }
  if (include.length === 0) {
    throw new Error(`${CONFIG_FILE_NAME} must define at least one path in "include".`);
  }

  return { remote, repository, ref, include, exclude, hybridReview };
}

/**
 * Reads `starter-sync.lock.json` if present, otherwise returns null.
 * @param {string} rootDir
 * @returns {StarterSyncLock | null}
 */
export function loadSyncLock(rootDir) {
  const lockPath = join(rootDir, LOCK_FILE_NAME);
  if (!existsSync(lockPath)) {
    return null;
  }
  return JSON.parse(readFileSync(lockPath, 'utf8'));
}

/**
 * Recursively walks local files matching `include` minus `exclude`.
 * @param {string} rootDir
 * @param {string[]} include
 * @param {string[]} exclude
 * @returns {string[]}
 */
export function collectLocalManagedFiles(rootDir, include, exclude) {
  /** @type {Set<string>} */
  const files = new Set();

  /** @param {string} absDir */
  function walk(absDir) {
    for (const entry of readdirSync(absDir)) {
      const full = join(absDir, entry);
      const rel = normalizeRelPath(relative(rootDir, full));
      if (matchesPathList(rel, exclude)) {
        continue;
      }
      const stat = statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (stat.isFile()) {
        files.add(rel);
      }
    }
  }

  for (const inc of include) {
    const absTarget = join(rootDir, inc);
    if (!existsSync(absTarget) || matchesPathList(inc, exclude)) {
      continue;
    }
    const stat = statSync(absTarget);
    if (stat.isDirectory()) {
      walk(absTarget);
    } else if (stat.isFile()) {
      files.add(normalizeRelPath(inc));
    }
  }

  return [...files].sort();
}

/**
 * Runs a git command returning stdout as Buffer.
 * @param {string[]} args
 * @param {string} cwd
 * @returns {Buffer}
 */
function runGitBuffer(args, cwd) {
  const result = spawnSync('git', args, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    const stderr = result.stderr ? result.stderr.toString('utf8').trim() : '';
    throw new Error(`git ${args.join(' ')} failed (exit ${String(result.status)})${stderr ? `: ${stderr}` : ''}`);
  }
  return result.stdout;
}

/**
 * Runs a git command returning trimmed UTF-8 stdout.
 * @param {string[]} args
 * @param {string} cwd
 * @returns {string}
 */
function runGitText(args, cwd) {
  return runGitBuffer(args, cwd).toString('utf8').trim();
}

/**
 * Verifies local starter-owned files against `starter-sync.lock.json` (offline).
 * Returns `{ hasLock: false, inSync: true, ... }` when no lockfile exists (e.g., in starter repo itself).
 *
 * @param {string} rootDir
 * @returns {{
 *   hasLock: boolean;
 *   inSync: boolean;
 *   modified: string[];
 *   deleted: string[];
 *   added: string[];
 * }}
 */
export function checkStarterDrift(rootDir) {
  const lock = loadSyncLock(rootDir);
  if (!lock) {
    return { hasLock: false, inSync: true, modified: [], deleted: [], added: [] };
  }

  const config = loadSyncConfig(rootDir);
  const localFiles = new Set(collectLocalManagedFiles(rootDir, config.include, config.exclude));
  const lockedFiles = lock.files ?? {};

  /** @type {string[]} */
  const modified = [];
  /** @type {string[]} */
  const deleted = [];
  /** @type {string[]} */
  const added = [];

  for (const [relPath, expectedHash] of Object.entries(lockedFiles).sort(([a], [b]) => a.localeCompare(b))) {
    if (matchesPathList(relPath, config.exclude) || !matchesPathList(relPath, config.include)) {
      continue;
    }
    const absPath = join(rootDir, relPath);
    if (!existsSync(absPath)) {
      deleted.push(relPath);
      continue;
    }
    const actualHash = sha256Buffer(readFileSync(absPath));
    if (actualHash !== expectedHash) {
      modified.push(relPath);
    }
  }

  for (const localPath of localFiles) {
    if (!(localPath in lockedFiles)) {
      added.push(localPath);
    }
  }

  return {
    hasLock: true,
    inSync: modified.length === 0 && deleted.length === 0 && added.length === 0,
    modified,
    deleted,
    added
  };
}

/**
 * Writes `starter-sync.lock.json` from the current local files matching `starter-sync.config.json`.
 * Useful right after cloning/initializing a derived project.
 *
 * @param {string} rootDir
 * @param {{ commit?: string; ref?: string; dryRun?: boolean }} [options]
 * @returns {StarterSyncLock}
 */
export function writeLockFromLocal(rootDir, options = {}) {
  const config = loadSyncConfig(rootDir);
  const localFiles = collectLocalManagedFiles(rootDir, config.include, config.exclude);
  /** @type {Record<string, string>} */
  const files = {};
  for (const relPath of localFiles) {
    files[relPath] = sha256Buffer(readFileSync(join(rootDir, relPath)));
  }

  let commit = options.commit ?? '';
  if (!commit) {
    try {
      commit = runGitText(['rev-parse', 'HEAD'], rootDir);
    } catch {
      commit = 'unknown';
    }
  }

  /** @type {StarterSyncLock} */
  const lock = {
    version: 1,
    repository: config.repository,
    ref: options.ref ?? config.ref,
    commit,
    syncedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    files
  };

  if (!options.dryRun) {
    writeFileSync(join(rootDir, LOCK_FILE_NAME), `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
  }

  return lock;
}

/**
 * Removes empty directories upward up to (but not including) `stopDir`.
 * @param {string} dirPath
 * @param {string} stopDir
 */
function pruneEmptyDirs(dirPath, stopDir) {
  let current = resolve(dirPath);
  const boundary = resolve(stopDir);
  while (current !== boundary && current.startsWith(boundary)) {
    if (!existsSync(current)) {
      current = dirname(current);
      continue;
    }
    if (readdirSync(current).length > 0) {
      break;
    }
    rmSync(current, { recursive: true, force: true });
    current = dirname(current);
  }
}

/**
 * Syncs starter-owned files defined in `starter-sync.config.json` from either
 * a local starter git repository (`--source <dir>`) or the configured git remote.
 *
 * @param {string} rootDir
 * @param {{
 *   source?: string;
 *   ref?: string;
 *   dryRun?: boolean;
 *   force?: boolean;
 *   noFetch?: boolean;
 * }} [options]
 */
export function syncFromStarter(rootDir, options = {}) {
  const config = loadSyncConfig(rootDir);
  const targetRef = options.ref?.trim() || config.ref;
  const dryRun = options.dryRun === true;
  const force = options.force === true;

  // Guard against overwriting uncommitted local edits to starter-owned files
  if (!force && !dryRun) {
    const drift = checkStarterDrift(rootDir);
    if (drift.hasLock && !drift.inSync) {
      const drifted = [...drift.modified, ...drift.deleted, ...drift.added];
      throw new Error(
        `Local drift detected in ${String(drifted.length)} starter-owned file(s): ${drifted.slice(0, 5).join(', ')}${drifted.length > 5 ? ', ...' : ''}. ` +
          `Apply fixes in angular-starter first (or re-run with --force to discard local edits).`
      );
    }
  }

  const prevLock = loadSyncLock(rootDir);
  let gitRepoDir = rootDir;
  let resolvedCommit = '';

  if (options.source) {
    gitRepoDir = resolve(rootDir, options.source);
    if (!existsSync(join(gitRepoDir, '.git'))) {
      throw new Error(`--source "${options.source}" is not a git repository (missing .git directory).`);
    }
    resolvedCommit = runGitText(['rev-parse', '--verify', `${targetRef}^{commit}`], gitRepoDir);
  } else {
    const remotes = runGitText(['remote'], rootDir)
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);

    if (!remotes.includes(config.remote)) {
      if (dryRun) {
        throw new Error(
          `Git remote "${config.remote}" is not configured yet. Run without --dry-run or add it manually:\n` +
            `  git remote add ${config.remote} ${config.repository}`
        );
      }
      runGitText(['remote', 'add', config.remote, config.repository], rootDir);
    }

    if (!options.noFetch) {
      runGitText(['fetch', '--tags', config.remote, targetRef], rootDir);
      resolvedCommit = runGitText(['rev-parse', '--verify', 'FETCH_HEAD^{commit}'], rootDir);
    } else {
      const candidateRefs = [`${config.remote}/${targetRef}`, targetRef];
      for (const candidate of candidateRefs) {
        const probe = spawnSync('git', ['rev-parse', '--verify', `${candidate}^{commit}`], {
          cwd: rootDir,
          stdio: ['ignore', 'pipe', 'pipe']
        });
        if (probe.status === 0) {
          resolvedCommit = probe.stdout.toString('utf8').trim();
          break;
        }
      }
      if (!resolvedCommit) {
        throw new Error(`Could not resolve ref "${targetRef}" locally with --no-fetch.`);
      }
    }
  }

  // List upstream files within `include`
  const rawTreeList = runGitText(['ls-tree', '-r', '--name-only', resolvedCommit, '--', ...config.include], gitRepoDir);
  const upstreamFiles = rawTreeList
    ? rawTreeList
        .split(/\r?\n/)
        .map((line) => normalizeRelPath(line.trim()))
        .filter((rel) => rel && !matchesPathList(rel, config.exclude))
        .sort()
    : [];

  const upstreamSet = new Set(upstreamFiles);
  const localFiles = collectLocalManagedFiles(rootDir, config.include, config.exclude);

  /** @type {string[]} */
  const added = [];
  /** @type {string[]} */
  const updated = [];
  /** @type {string[]} */
  const deleted = [];
  /** @type {string[]} */
  const unchanged = [];
  /** @type {Record<string, string>} */
  const nextLockFiles = {};

  for (const relPath of upstreamFiles) {
    const content = runGitBuffer(['show', `${resolvedCommit}:${relPath}`], gitRepoDir);
    const upstreamHash = sha256Buffer(content);
    nextLockFiles[relPath] = upstreamHash;

    const absPath = join(rootDir, relPath);
    if (!existsSync(absPath)) {
      added.push(relPath);
      if (!dryRun) {
        mkdirSync(dirname(absPath), { recursive: true });
        writeFileSync(absPath, content);
      }
    } else {
      const localHash = sha256Buffer(readFileSync(absPath));
      if (localHash !== upstreamHash) {
        updated.push(relPath);
        if (!dryRun) {
          writeFileSync(absPath, content);
        }
      } else {
        unchanged.push(relPath);
      }
    }
  }

  for (const localPath of localFiles) {
    if (!upstreamSet.has(localPath)) {
      deleted.push(localPath);
      if (!dryRun) {
        const absPath = join(rootDir, localPath);
        rmSync(absPath, { force: true });
        pruneEmptyDirs(dirname(absPath), rootDir);
      }
    }
  }

  // Check if any hybridReview files changed between prevLock.commit and resolvedCommit
  /** @type {string[]} */
  let hybridChanged = [];
  if (prevLock?.commit && prevLock.commit !== 'unknown' && prevLock.commit !== resolvedCommit) {
    const checkPrev = spawnSync('git', ['cat-file', '-e', `${prevLock.commit}^{commit}`], {
      cwd: gitRepoDir,
      stdio: 'ignore'
    });
    if (checkPrev.status === 0 && config.hybridReview.length > 0) {
      const diffText = runGitText(
        ['diff', '--name-only', `${prevLock.commit}..${resolvedCommit}`, '--', ...config.hybridReview],
        gitRepoDir
      );
      hybridChanged = diffText
        ? diffText
            .split(/\r?\n/)
            .map((line) => normalizeRelPath(line.trim()))
            .filter(Boolean)
            .sort()
        : [];
    }
  }

  /** @type {StarterSyncLock} */
  const nextLock = {
    version: 1,
    repository: config.repository,
    ref: targetRef,
    commit: resolvedCommit,
    syncedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    files: nextLockFiles
  };

  if (!dryRun) {
    writeFileSync(join(rootDir, LOCK_FILE_NAME), `${JSON.stringify(nextLock, null, 2)}\n`, 'utf8');
  }

  return {
    commit: resolvedCommit,
    ref: targetRef,
    added,
    updated,
    deleted,
    unchanged,
    hybridChanged,
    lock: nextLock
  };
}

function printHelp() {
  process.stdout.write(`Usage: npm run sync:starter -- [options]

Config-driven upstream sync for projects derived from angular-starter.
Reads managed paths from ${CONFIG_FILE_NAME} and records hashes in ${LOCK_FILE_NAME}.

Options:
  --source <path>    Sync from a local angular-starter git repository (offline/local dev)
  --ref <ref>        Override git branch, tag, or commit SHA from ${CONFIG_FILE_NAME}
  --dry-run          Preview added, updated, and deleted files without modifying disk
  --check            Offline drift check: fail if starter-owned files were edited locally
  --write-lock       Create/refresh ${LOCK_FILE_NAME} from current local files
  --no-fetch         Skip git fetch when syncing from remote (use already fetched refs)
  --force            Overwrite starter-owned files even if local drift is detected
  -h, --help         Show this help message

Examples:
  npm run sync:starter
  npm run sync:starter -- --dry-run
  npm run sync:starter -- --source ../angular-starter
  npm run sync:starter -- --ref v0.6.0
  npm run sync:starter -- --check
`);
}

function main() {
  const { values } = parseArgs({
    options: {
      source: { type: 'string' },
      ref: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      check: { type: 'boolean', default: false },
      'write-lock': { type: 'boolean', default: false },
      'no-fetch': { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false }
    }
  });

  if (values.help) {
    printHelp();
    return;
  }

  const rootDir = resolve(process.cwd());

  if (values.check) {
    const result = checkStarterDrift(rootDir);
    if (!result.hasLock) {
      process.stdout.write(`[sync:starter] No ${LOCK_FILE_NAME} found — skipping derived-project drift check.\n`);
      return;
    }
    if (result.inSync) {
      process.stdout.write('[sync:starter] All starter-owned files match starter-sync.lock.json (no local drift).\n');
      return;
    }
    process.stderr.write(
      '\n[sync:starter] Upstream-First drift detected! Starter-owned files were modified locally:\n'
    );
    for (const f of result.modified) {
      process.stderr.write(`  M ${f}\n`);
    }
    for (const f of result.deleted) {
      process.stderr.write(`  D ${f}\n`);
    }
    for (const f of result.added) {
      process.stderr.write(`  A ${f}\n`);
    }
    process.stderr.write(
      '\nMake core/layout/starter changes in angular-starter first, commit there, then run `npm run sync:starter`.\n' +
        'If a file is intentionally forked for this project, add it to "exclude" in starter-sync.config.json.\n\n'
    );
    process.exitCode = 1;
    return;
  }

  if (values['write-lock']) {
    const lock = writeLockFromLocal(rootDir, {
      ref: values.ref,
      dryRun: Boolean(values['dry-run'])
    });
    process.stdout.write(
      `[sync:starter] ${values['dry-run'] ? '[DRY RUN] Would write' : 'Wrote'} ${LOCK_FILE_NAME} (${String(Object.keys(lock.files).length)} files, commit ${lock.commit.slice(0, 7)}).\n`
    );
    return;
  }

  const result = syncFromStarter(rootDir, {
    source: values.source,
    ref: values.ref,
    dryRun: Boolean(values['dry-run']),
    force: Boolean(values.force),
    noFetch: Boolean(values['no-fetch'])
  });

  const prefix = values['dry-run'] ? '[sync:starter] [DRY RUN]' : '[sync:starter]';
  process.stdout.write(
    `${prefix} Synced ref "${result.ref}" @ ${result.commit.slice(0, 7)}: ` +
      `${String(result.added.length)} added, ${String(result.updated.length)} updated, ` +
      `${String(result.deleted.length)} deleted, ${String(result.unchanged.length)} unchanged.\n`
  );

  for (const f of result.added) {
    process.stdout.write(`  + ${f}\n`);
  }
  for (const f of result.updated) {
    process.stdout.write(`  ~ ${f}\n`);
  }
  for (const f of result.deleted) {
    process.stdout.write(`  - ${f}\n`);
  }

  if (result.hybridChanged.length > 0) {
    process.stdout.write('\n[sync:starter] Hybrid files changed in starter since last sync (review manually):\n');
    for (const f of result.hybridChanged) {
      process.stdout.write(`  ! ${f}\n`);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`[sync:starter] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
