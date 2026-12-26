import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { syncSitemapLastMod } from './sync-seo-files.mjs';

const SEMVER_REGEX = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

/**
 * Computes the next semantic version from a bump keyword (`patch`, `minor`, `major`)
 * or an explicit semver string (e.g. `0.3.0`, `1.0.0-rc.1`).
 *
 * @param {string} currentVersion
 * @param {string} bumpOrVersion
 * @returns {string}
 */
export function computeNextVersion(currentVersion, bumpOrVersion) {
  const currentMatch = SEMVER_REGEX.exec(currentVersion.trim());
  if (!currentMatch) {
    throw new Error(`Current package.json version "${currentVersion}" is not valid semver.`);
  }

  const major = Number(currentMatch[1]);
  const minor = Number(currentMatch[2]);
  const patch = Number(currentMatch[3]);

  const input = bumpOrVersion.trim().replace(/^v/i, '');
  let nextVersion;

  if (input === 'patch') {
    nextVersion = `${String(major)}.${String(minor)}.${String(patch + 1)}`;
  } else if (input === 'minor') {
    nextVersion = `${String(major)}.${String(minor + 1)}.0`;
  } else if (input === 'major') {
    nextVersion = `${String(major + 1)}.0.0`;
  } else if (SEMVER_REGEX.test(input)) {
    nextVersion = input;
  } else {
    throw new Error(
      `Invalid release target "${bumpOrVersion}". Use "patch", "minor", "major", or an explicit semver (e.g. "0.3.0").`
    );
  }

  if (nextVersion === currentVersion.trim()) {
    throw new Error(`Target version "${nextVersion}" is identical to the current version.`);
  }

  return nextVersion;
}

/**
 * Normalizes escaped `\n` sequences passed via CLI flags (e.g. `--notes "- A\n- B"`).
 *
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeCliNotes(raw) {
  if (!raw) {
    return '';
  }
  return raw.replace(/\\n/g, '\n').trim();
}

/**
 * Builds the annotated git tag message, embedding optional custom release highlights.
 *
 * @param {string} tagName
 * @param {string | null | undefined} notes
 * @returns {string}
 */
export function buildReleaseTagMessage(tagName, notes) {
  const trimmedNotes = notes?.trim() ?? '';
  if (!trimmedNotes) {
    return `Release ${tagName}`;
  }
  return `Release ${tagName}\n\n${trimmedNotes}`;
}

/**
 * Updates version strings across package.json, package-lock.json,
 * src/environments/environment.base.ts, and docs/project/team-context/status.md.
 *
 * @param {string} rootDir
 * @param {string} nextVersion
 * @param {{ dryRun?: boolean; date?: string; releaseDate?: string }} [options]
 * @returns {{ updatedFiles: string[] }}
 */
export function applyReleaseVersionToDir(rootDir, nextVersion, options = {}) {
  const dryRun = options.dryRun === true;
  const releaseDate = options.releaseDate ?? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const dateStr = options.date ?? releaseDate.slice(0, 10);
  /** @type {string[]} */
  const updatedFiles = [];

  /**
   * @param {string} relPath
   * @param {(content: string) => string} transform
   */
  function updateFile(relPath, transform) {
    const absPath = join(rootDir, relPath);
    if (!existsSync(absPath)) {
      return;
    }
    const original = readFileSync(absPath, 'utf8');
    const updated = transform(original);
    if (updated !== original) {
      if (!dryRun) {
        writeFileSync(absPath, updated, 'utf8');
      }
      updatedFiles.push(relPath);
    }
  }

  updateFile('package.json', (content) => {
    const pkg = JSON.parse(content);
    pkg.version = nextVersion;
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  updateFile('package-lock.json', (content) => {
    const lock = JSON.parse(content);
    lock.version = nextVersion;
    if (lock.packages && typeof lock.packages[''] === 'object' && lock.packages[''] !== null) {
      lock.packages[''].version = nextVersion;
    }
    return `${JSON.stringify(lock, null, 2)}\n`;
  });

  updateFile('src/environments/environment.base.ts', (content) => {
    if (!/appVersion:\s*'[^']+'/.test(content)) {
      throw new Error('Could not find appVersion property in src/environments/environment.base.ts.');
    }
    if (!/releaseDate:\s*'[^']+'/.test(content)) {
      throw new Error('Could not find releaseDate property in src/environments/environment.base.ts.');
    }
    return content
      .replace(/appVersion:\s*'[^']+'/, `appVersion: '${nextVersion}'`)
      .replace(/releaseDate:\s*'[^']+'/, `releaseDate: '${releaseDate}'`);
  });

  updateFile('docs/project/team-context/status.md', (content) => {
    let next = content.replace(/(\*\*Current Version \/ Baseline\*\*:\s*`)v[^`]+(`)/, `$1v${nextVersion}$2`);
    next = next.replace(/(\*\*Last Updated\*\*:\s*)\d{4}-\d{2}-\d{2}/, `$1${dateStr}`);
    return next;
  });

  updateFile('public/sitemap.xml', (content) => syncSitemapLastMod(content, dateStr));

  return { updatedFiles };
}

/**
 * @param {string} command
 * @param {string[]} args
 * @param {{ capture?: boolean; cwd: string }} options
 * @returns {string}
 */
function runCommand(command, args, options) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
    shell: process.platform === 'win32' && command === 'npm'
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    const stderr = typeof result.stderr === 'string' ? result.stderr.trim() : '';
    throw new Error(
      `Command failed (${command} ${args.join(' ')}) with exit code ${String(result.status)}${stderr ? `: ${stderr}` : ''}`
    );
  }
  return typeof result.stdout === 'string' ? result.stdout.trim() : '';
}

function printHelp() {
  process.stdout.write(`Usage: npm run release -- <patch|minor|major|x.y.z> [options]

Automates version bumping, appVersion sync, verification, git commit, annotated v<version> tag, and push.

Options:
  --notes <text>      Optional custom release highlights embedded in the annotated tag message
  --notes-file <path> Read custom release highlights markdown from a file
  --dry-run           Preview version bump and git actions without modifying files or running git commands
  --no-push           Create the release commit and tag locally without pushing to origin
  --skip-verify       Skip pre-commit verification (verify:docs-sync, lint, prettier:check, test:scripts, test)
  --allow-branch      Allow releasing from a branch other than main
  -h, --help          Show this help message

Examples:
  npm run release:patch
  npm run release:minor -- --notes "- Added automated release notes"
  npm run release -- 0.3.0 --notes-file release-highlights.md --dry-run
  npm run release -- 0.3.0-rc.1 --no-push
`);
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      notes: { type: 'string' },
      'notes-file': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'no-push': { type: 'boolean', default: false },
      'skip-verify': { type: 'boolean', default: false },
      'allow-branch': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false }
    }
  });

  if (values.help || positionals.length === 0) {
    printHelp();
    process.exit(values.help ? 0 : 1);
  }

  if (values.notes && values['notes-file']) {
    throw new Error('Cannot specify both --notes and --notes-file.');
  }

  const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
  let releaseNotes = normalizeCliNotes(values.notes);
  if (values['notes-file']) {
    const notesPath = resolve(rootDir, values['notes-file']);
    if (!existsSync(notesPath)) {
      throw new Error(`Release notes file not found: ${values['notes-file']}`);
    }
    releaseNotes = readFileSync(notesPath, 'utf8').trim();
  }

  const pkgPath = join(rootDir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const currentVersion = String(pkg.version);
  const nextVersion = computeNextVersion(currentVersion, positionals[0]);
  const tagName = `v${nextVersion}`;
  const tagMessage = buildReleaseTagMessage(tagName, releaseNotes);
  const dryRun = values['dry-run'];
  const noPush = values['no-push'];
  const skipVerify = values['skip-verify'];
  const allowBranch = values['allow-branch'];

  if (!dryRun) {
    const dirty = runCommand('git', ['status', '--porcelain'], { cwd: rootDir, capture: true });
    if (dirty) {
      throw new Error('Working tree has uncommitted changes. Commit or stash them before releasing.');
    }

    const branch = runCommand('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: rootDir, capture: true });
    if (!allowBranch && branch !== 'main') {
      throw new Error(`Releases must run from "main" (current branch: "${branch}"). Pass --allow-branch to override.`);
    }

    const existingTag = spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tagName}`], {
      cwd: rootDir,
      stdio: 'ignore'
    });
    if (existingTag.status === 0) {
      throw new Error(`Git tag "${tagName}" already exists.`);
    }
  }

  const { updatedFiles } = applyReleaseVersionToDir(rootDir, nextVersion, { dryRun });

  process.stdout.write(`\n[release] ${dryRun ? '[DRY RUN] ' : ''}v${currentVersion} -> ${tagName}\n`);
  process.stdout.write(`[release] Files to update:\n`);
  for (const file of updatedFiles) {
    process.stdout.write(`  - ${file}\n`);
  }

  if (dryRun) {
    process.stdout.write(`[release] Planned commit: chore(release): ${tagName}\n`);
    process.stdout.write(`[release] Planned tag:    ${tagName}\n`);
    if (releaseNotes) {
      process.stdout.write(`[release] Planned highlights:\n${releaseNotes}\n`);
    }
    process.stdout.write(
      `[release] Planned push:   ${noPush ? '(skipped via --no-push)' : `git push origin HEAD && git push origin ${tagName}`}\n`
    );
    return;
  }

  if (!skipVerify) {
    process.stdout.write('\n[release] Running verification checks...\n');
    runCommand('npm', ['run', 'verify:docs-sync'], { cwd: rootDir });
    runCommand('npm', ['run', 'lint'], { cwd: rootDir });
    runCommand('npm', ['run', 'prettier:check'], { cwd: rootDir });
    runCommand('npm', ['run', 'test:scripts'], { cwd: rootDir });
    runCommand('npm', ['test'], { cwd: rootDir });
  }

  process.stdout.write('\n[release] Creating release commit and tag...\n');
  runCommand('git', ['add', ...updatedFiles], { cwd: rootDir });
  runCommand('git', ['commit', '-m', `chore(release): ${tagName}`], { cwd: rootDir });
  runCommand('git', ['tag', '-a', tagName, '-m', tagMessage], { cwd: rootDir });

  if (!noPush) {
    process.stdout.write('\n[release] Pushing branch and tag to origin...\n');
    runCommand('git', ['push', 'origin', 'HEAD'], { cwd: rootDir });
    runCommand('git', ['push', 'origin', tagName], { cwd: rootDir });
    process.stdout.write(
      `\n[release] Done! Tag ${tagName} pushed — GitHub Actions release.yml will create the GitHub Release and deploy.\n`
    );
  } else {
    process.stdout.write(
      `\n[release] Created local commit and tag ${tagName} (--no-push). Push when ready:\n  git push origin HEAD && git push origin ${tagName}\n`
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`\n[release] Error: ${message}\n`);
    process.exit(1);
  }
}
