import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const CONVENTIONAL_HEADER_REGEX = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/i;
const RELEASE_COMMIT_REGEX = /^chore\(release\):\s*v?\d+\.\d+\.\d+/i;
const BREAKING_FOOTER_REGEX = /^BREAKING[ -]CHANGE:\s*(.+)$/im;

const CATEGORY_ORDER = [
  { key: 'features', title: 'Features', types: new Set(['feat']) },
  { key: 'fixes', title: 'Bug Fixes', types: new Set(['fix']) },
  { key: 'perfRefactor', title: 'Performance & Refactoring', types: new Set(['perf', 'refactor']) },
  { key: 'docs', title: 'Documentation', types: new Set(['docs']) },
  {
    key: 'maintenance',
    title: 'Maintenance & CI',
    types: new Set(['build', 'ci', 'test', 'style', 'chore', 'revert'])
  },
  { key: 'other', title: 'Other Changes', types: new Set() }
];

/**
 * @typedef {{
 *   hash: string;
 *   shortHash: string;
 *   subject: string;
 *   body?: string;
 * }} RawCommit
 */

/**
 * @typedef {{
 *   type: string | null;
 *   scope: string | null;
 *   description: string;
 *   breaking: boolean;
 *   breakingNote: string | null;
 *   shortHash: string;
 *   subject: string;
 *   isReleaseCommit: boolean;
 * }} ParsedCommit
 */

/**
 * Parses a single commit header and body according to the Angular Conventional Commit format.
 *
 * @param {RawCommit} commit
 * @returns {ParsedCommit}
 */
export function parseConventionalCommit(commit) {
  const subject = commit.subject.trim();
  const body = (commit.body ?? '').trim();
  const shortHash = commit.shortHash || commit.hash.slice(0, 7);
  const isReleaseCommit = RELEASE_COMMIT_REGEX.test(subject);

  const match = CONVENTIONAL_HEADER_REGEX.exec(subject);
  const breakingMatch = BREAKING_FOOTER_REGEX.exec(body);

  if (!match) {
    return {
      type: null,
      scope: null,
      description: subject,
      breaking: Boolean(breakingMatch),
      breakingNote: breakingMatch ? breakingMatch[1].trim() : null,
      shortHash,
      subject,
      isReleaseCommit
    };
  }

  const type = match[1].toLowerCase();
  const scope = match[2] ? match[2].trim() : null;
  const hasBang = Boolean(match[3]);
  const description = match[4].trim();

  return {
    type,
    scope,
    description,
    breaking: hasBang || Boolean(breakingMatch),
    breakingNote: breakingMatch ? breakingMatch[1].trim() : null,
    shortHash,
    subject,
    isReleaseCommit
  };
}

/**
 * Extracts custom release highlights from an annotated tag message.
 * Strips the default `Release v<version>` header line if present.
 *
 * @param {string | null | undefined} tagMessage
 * @returns {string | null}
 */
export function extractCustomHighlights(tagMessage) {
  if (!tagMessage) {
    return null;
  }

  const normalized = tagMessage.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return null;
  }

  const lines = normalized.split('\n');
  if (/^Release\s+v?\d+\.\d+\.\d+/i.test(lines[0].trim())) {
    const rest = lines.slice(1).join('\n').trim();
    return rest.length > 0 ? rest : null;
  }

  return normalized;
}

/**
 * Parses a GitHub `owner/repo` slug from a git remote URL.
 *
 * @param {string | null | undefined} remoteUrl
 * @returns {string | null}
 */
export function parseRepoSlugFromRemoteUrl(remoteUrl) {
  if (!remoteUrl) {
    return null;
  }
  const trimmed = remoteUrl.trim();
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?$/i.exec(trimmed);
  return match ? match[1] : null;
}

/**
 * Formats a parsed commit into a markdown bullet line.
 *
 * @param {ParsedCommit} commit
 * @returns {string}
 */
function formatCommitBullet(commit) {
  const prefix = commit.scope ? `**${commit.scope}**: ` : '';
  return `- ${prefix}${commit.description} (\`${commit.shortHash}\`)`;
}

/**
 * Pluralizes a label with its count.
 *
 * @param {number} count
 * @param {string} singular
 * @param {string} plural
 * @returns {string}
 */
function pluralize(count, singular, plural) {
  return `**${String(count)} ${count === 1 ? singular : plural}**`;
}

/**
 * Builds an automatic one-line summary sentence from categorized commits.
 *
 * @param {Record<string, ParsedCommit[]>} grouped
 * @param {ParsedCommit[]} breakingCommits
 * @returns {string}
 */
function buildAutoSummary(grouped, breakingCommits) {
  /** @type {string[]} */
  const parts = [];

  if (breakingCommits.length > 0) {
    parts.push(pluralize(breakingCommits.length, 'breaking change', 'breaking changes'));
  }
  if (grouped['features'].length > 0) {
    parts.push(pluralize(grouped['features'].length, 'feature', 'features'));
  }
  if (grouped['fixes'].length > 0) {
    parts.push(pluralize(grouped['fixes'].length, 'bug fix', 'bug fixes'));
  }
  if (grouped['perfRefactor'].length > 0) {
    parts.push(
      pluralize(grouped['perfRefactor'].length, 'refactoring/performance update', 'refactoring/performance updates')
    );
  }

  const docsAndMaintCount = grouped['docs'].length + grouped['maintenance'].length + grouped['other'].length;
  if (docsAndMaintCount > 0) {
    parts.push(pluralize(docsAndMaintCount, 'documentation/maintenance update', 'documentation/maintenance updates'));
  }

  if (parts.length === 0) {
    return 'Maintenance release with no user-facing commit changes.';
  }

  if (parts.length === 1) {
    return `This release includes ${parts[0]}.`;
  }

  const last = parts.pop();
  return `This release includes ${parts.join(', ')}, and ${last}.`;
}

/**
 * Builds complete GitHub Release notes markdown with Highlights, Breaking Changes,
 * categorized commits, and Full Changelog link.
 *
 * @param {{
 *   tag: string;
 *   previousTag?: string | null;
 *   commits: RawCommit[];
 *   customHighlights?: string | null;
 *   repoSlug?: string | null;
 * }} options
 * @returns {string}
 */
export function buildReleaseNotes(options) {
  const { tag, previousTag = null, commits, customHighlights = null, repoSlug = null } = options;

  const parsedCommits = commits.map(parseConventionalCommit).filter((c) => !c.isReleaseCommit);

  /** @type {Record<string, ParsedCommit[]>} */
  const grouped = {
    features: [],
    fixes: [],
    perfRefactor: [],
    docs: [],
    maintenance: [],
    other: []
  };

  /** @type {ParsedCommit[]} */
  const breakingCommits = [];

  for (const commit of parsedCommits) {
    if (commit.breaking) {
      breakingCommits.push(commit);
    }

    const matchedCategory = CATEGORY_ORDER.find((cat) => commit.type !== null && cat.types.has(commit.type));
    if (matchedCategory) {
      grouped[matchedCategory.key].push(commit);
    } else {
      grouped['other'].push(commit);
    }
  }

  /** @type {string[]} */
  const sections = [];

  // 1. Highlights / Summary section
  const trimmedHighlights = customHighlights?.trim() ?? '';
  if (trimmedHighlights) {
    sections.push(`## Highlights\n\n${trimmedHighlights}`);
  } else {
    sections.push(`## Summary\n\n${buildAutoSummary(grouped, breakingCommits)}`);
  }

  // 2. Breaking Changes section
  if (breakingCommits.length > 0) {
    const lines = breakingCommits.map((commit) => {
      const note = commit.breakingNote ?? commit.description;
      const prefix = commit.scope ? `**${commit.scope}**: ` : '';
      return `- ${prefix}${note} (\`${commit.shortHash}\`)`;
    });
    sections.push(`## Breaking Changes\n\n${lines.join('\n')}`);
  }

  // 3. What's Changed section
  /** @type {string[]} */
  const categoryBlocks = [];
  for (const category of CATEGORY_ORDER) {
    const items = grouped[category.key];
    if (items.length === 0) {
      continue;
    }
    const bullets = items.map(formatCommitBullet).join('\n');
    categoryBlocks.push(`### ${category.title}\n\n${bullets}`);
  }

  if (categoryBlocks.length > 0) {
    sections.push(`## What's Changed\n\n${categoryBlocks.join('\n\n')}`);
  }

  // 4. Full Changelog link
  if (repoSlug) {
    if (previousTag) {
      sections.push(`**Full Changelog**: https://github.com/${repoSlug}/compare/${previousTag}...${tag}`);
    } else {
      sections.push(`**Full Changelog**: https://github.com/${repoSlug}/commits/${tag}`);
    }
  }

  return `${sections.join('\n\n')}\n`;
}

/**
 * @param {string[]} args
 * @param {string} cwd
 * @returns {{ status: number | null; stdout: string; stderr: string }}
 */
function runGit(args, cwd) {
  const result = spawnSync('git', args, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8'
  });

  if (result.error) {
    throw result.error;
  }

  return {
    status: result.status,
    stdout: typeof result.stdout === 'string' ? result.stdout : '',
    stderr: typeof result.stderr === 'string' ? result.stderr : ''
  };
}

/**
 * Finds the previous reachable git tag before `currentTag`.
 *
 * @param {string} cwd
 * @param {string} currentTag
 * @returns {string | null}
 */
export function findPreviousTag(cwd, currentTag) {
  const ref = currentTag === 'HEAD' ? 'HEAD' : `${currentTag}^`;
  const result = runGit(['describe', '--tags', '--abbrev=0', ref], cwd);
  if (result.status !== 0) {
    return null;
  }
  const tag = result.stdout.trim();
  return tag.length > 0 ? tag : null;
}

/**
 * Reads the annotated tag message for a git tag (returns null for lightweight tags or non-tags).
 *
 * @param {string} cwd
 * @param {string} tag
 * @returns {string | null}
 */
export function readTagMessage(cwd, tag) {
  if (!tag || tag === 'HEAD') {
    return null;
  }
  const result = runGit(['tag', '-l', '--format=%(contents)', tag], cwd);
  if (result.status !== 0) {
    return null;
  }
  const content = result.stdout.trim();
  return content.length > 0 ? content : null;
}

/**
 * Reads commits between `previousTag` and `currentTag` (non-merge commits).
 *
 * @param {string} cwd
 * @param {string} currentTag
 * @param {string | null} previousTag
 * @returns {RawCommit[]}
 */
export function readCommitsInRange(cwd, currentTag, previousTag) {
  const range = previousTag ? `${previousTag}..${currentTag}` : currentTag;
  const recordSep = '\x1e';
  const fieldSep = '\x1f';
  const format = `%H${fieldSep}%h${fieldSep}%s${fieldSep}%b${recordSep}`;

  const result = runGit(['log', '--no-merges', `--format=${format}`, range], cwd);
  if (result.status !== 0) {
    throw new Error(`Failed to read git log for range "${range}": ${result.stderr.trim()}`);
  }

  /** @type {RawCommit[]} */
  const commits = [];
  for (const rawRecord of result.stdout.split(recordSep)) {
    const record = rawRecord.trim();
    if (!record) {
      continue;
    }
    const [hash = '', shortHash = '', subject = '', body = ''] = record.split(fieldSep);
    if (!hash || !subject) {
      continue;
    }
    commits.push({ hash: hash.trim(), shortHash: shortHash.trim(), subject: subject.trim(), body: body.trim() });
  }
  return commits;
}

/**
 * Resolves the GitHub `owner/repo` slug from an explicit value, `GITHUB_REPOSITORY`, or git `origin`.
 *
 * @param {string} cwd
 * @param {string | undefined} explicitRepo
 * @returns {string | null}
 */
export function resolveRepoSlug(cwd, explicitRepo) {
  if (explicitRepo && explicitRepo.trim()) {
    return explicitRepo.trim();
  }
  if (process.env['GITHUB_REPOSITORY'] && process.env['GITHUB_REPOSITORY'].trim()) {
    return process.env['GITHUB_REPOSITORY'].trim();
  }
  const remoteResult = runGit(['remote', 'get-url', 'origin'], cwd);
  if (remoteResult.status !== 0) {
    return null;
  }
  return parseRepoSlugFromRemoteUrl(remoteResult.stdout);
}

function printHelp() {
  process.stdout.write(`Usage: node scripts/generate-release-notes.mjs [options]

Generates GitHub Release notes from Conventional Commits + optional custom highlights.

Options:
  --tag <tag>                Target git tag or ref (default: GITHUB_REF_NAME or HEAD)
  --previous-tag <tag>       Previous tag for changelog range (auto-detected if omitted)
  --repo <owner/repo>        GitHub repository slug (default: GITHUB_REPOSITORY or origin remote)
  --highlights <text>        Custom highlights markdown (overrides annotated tag message body)
  --highlights-file <path>   Read custom highlights markdown from a file
  --output <path>            Write generated markdown to a file instead of stdout
  -h, --help                 Show this help message

Examples:
  npm run release:notes -- --tag v0.6.0
  npm run release:notes -- --tag v0.6.0 --output release-notes.md
  npm run release:notes -- --tag HEAD --highlights "- Added new dashboard"
`);
}

function main() {
  const { values } = parseArgs({
    allowPositionals: false,
    options: {
      tag: { type: 'string' },
      'previous-tag': { type: 'string' },
      repo: { type: 'string' },
      highlights: { type: 'string' },
      'highlights-file': { type: 'string' },
      output: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false }
    }
  });

  if (values.help) {
    printHelp();
    process.exit(0);
  }

  if (values.highlights && values['highlights-file']) {
    throw new Error('Cannot specify both --highlights and --highlights-file.');
  }

  const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const tag = values.tag?.trim() || process.env['GITHUB_REF_NAME']?.trim() || 'HEAD';
  const previousTag = values['previous-tag']?.trim() || findPreviousTag(rootDir, tag);
  const repoSlug = resolveRepoSlug(rootDir, values.repo);

  let customHighlights = null;
  if (values.highlights) {
    customHighlights = values.highlights.replace(/\\n/g, '\n').trim();
  } else if (values['highlights-file']) {
    const highlightsPath = resolve(rootDir, values['highlights-file']);
    if (!existsSync(highlightsPath)) {
      throw new Error(`Highlights file not found: ${values['highlights-file']}`);
    }
    customHighlights = readFileSync(highlightsPath, 'utf8').trim();
  } else {
    customHighlights = extractCustomHighlights(readTagMessage(rootDir, tag));
  }

  const commits = readCommitsInRange(rootDir, tag, previousTag);
  const markdown = buildReleaseNotes({
    tag,
    previousTag,
    commits,
    customHighlights,
    repoSlug
  });

  if (values.output) {
    const outPath = resolve(rootDir, values.output);
    writeFileSync(outPath, markdown, 'utf8');
    process.stdout.write(`[release:notes] Wrote release notes for ${tag} to ${values.output}\n`);
  } else {
    process.stdout.write(markdown);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`\n[release:notes] Error: ${message}\n`);
    process.exit(1);
  }
}
