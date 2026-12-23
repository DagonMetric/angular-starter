import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildReleaseNotes,
  extractCustomHighlights,
  parseConventionalCommit,
  parseRepoSlugFromRemoteUrl
} from './generate-release-notes.mjs';

describe('generate-release-notes helpers', () => {
  it('parses conventional commits, scopes, breaking changes, and release commits', () => {
    const feat = parseConventionalCommit({
      hash: 'b061e1c0000000',
      shortHash: 'b061e1c',
      subject: 'feat(init): reset docs/project to clean templates'
    });
    assert.equal(feat.type, 'feat');
    assert.equal(feat.scope, 'init');
    assert.equal(feat.description, 'reset docs/project to clean templates');
    assert.equal(feat.breaking, false);
    assert.equal(feat.isReleaseCommit, false);

    const breakingBang = parseConventionalCommit({
      hash: '11111110000000',
      shortHash: '1111111',
      subject: 'feat(ssr)!: require explicit allowedHosts in production'
    });
    assert.equal(breakingBang.breaking, true);
    assert.equal(breakingBang.breakingNote, null);

    const breakingFooter = parseConventionalCommit({
      hash: '22222220000000',
      shortHash: '2222222',
      subject: 'refactor(config): rename site option',
      body: 'BREAKING CHANGE: `oldOption` was removed in favor of `newOption`.'
    });
    assert.equal(breakingFooter.breaking, true);
    assert.equal(breakingFooter.breakingNote, '`oldOption` was removed in favor of `newOption`.');

    const releaseCommit = parseConventionalCommit({
      hash: '15b6c190000000',
      shortHash: '15b6c19',
      subject: 'chore(release): v0.6.0'
    });
    assert.equal(releaseCommit.isReleaseCommit, true);
  });

  it('extracts custom highlights from annotated tag messages while ignoring default headers', () => {
    assert.equal(extractCustomHighlights('Release v0.6.0'), null);
    assert.equal(extractCustomHighlights('Release v0.6.0\n\n'), null);
    assert.equal(extractCustomHighlights(''), null);
    assert.equal(extractCustomHighlights(null), null);

    assert.equal(
      extractCustomHighlights('Release v0.7.0\n\n- Added automated release notes\n- Hardened SSR hosts'),
      '- Added automated release notes\n- Hardened SSR hosts'
    );
    assert.equal(extractCustomHighlights('- Standalone highlight line'), '- Standalone highlight line');
  });

  it('parses GitHub owner/repo slugs from HTTPS and SSH remote URLs', () => {
    assert.equal(
      parseRepoSlugFromRemoteUrl('https://github.com/DagonMetric/angular-starter.git'),
      'DagonMetric/angular-starter'
    );
    assert.equal(
      parseRepoSlugFromRemoteUrl('git@github.com:DagonMetric/angular-starter.git'),
      'DagonMetric/angular-starter'
    );
    assert.equal(
      parseRepoSlugFromRemoteUrl('https://github.com/DagonMetric/angular-starter'),
      'DagonMetric/angular-starter'
    );
    assert.equal(parseRepoSlugFromRemoteUrl('https://gitlab.com/org/repo.git'), null);
  });

  it('builds categorized release notes with automatic summary and Full Changelog link', () => {
    const notes = buildReleaseNotes({
      tag: 'v0.6.0',
      previousTag: 'v0.5.0',
      repoSlug: 'DagonMetric/angular-starter',
      commits: [
        { hash: '15b6c19', shortHash: '15b6c19', subject: 'chore(release): v0.6.0' },
        { hash: 'b061e1c', shortHash: 'b061e1c', subject: 'feat(init): reset docs/project to clean templates' },
        { hash: '9c823c3', shortHash: '9c823c3', subject: 'fix: skip initial view transition' },
        { hash: 'bd71555', shortHash: 'bd71555', subject: 'refactor(docs): split starter and project docs' },
        { hash: 'ffa1004', shortHash: 'ffa1004', subject: 'docs: tighten doc-code sync checks' },
        { hash: 'b1a5d3f', shortHash: 'b1a5d3f', subject: 'chore: run test:scripts in release' }
      ]
    });

    assert.match(notes, /## Summary/);
    assert.match(
      notes,
      /This release includes \*\*1 feature\*\*, \*\*1 bug fix\*\*, \*\*1 refactoring\/performance update\*\*, and \*\*2 documentation\/maintenance updates\*\*\./
    );
    assert.match(notes, /## What's Changed/);
    assert.match(notes, /### Features\n\n- \*\*init\*\*: reset docs\/project to clean templates \(`b061e1c`\)/);
    assert.match(notes, /### Bug Fixes\n\n- skip initial view transition \(`9c823c3`\)/);
    assert.match(
      notes,
      /### Performance & Refactoring\n\n- \*\*docs\*\*: split starter and project docs \(`bd71555`\)/
    );
    assert.match(notes, /### Documentation\n\n- tighten doc-code sync checks \(`ffa1004`\)/);
    assert.match(notes, /### Maintenance & CI\n\n- run test:scripts in release \(`b1a5d3f`\)/);
    assert.doesNotMatch(notes, /15b6c19/);
    assert.match(
      notes,
      /\*\*Full Changelog\*\*: https:\/\/github\.com\/DagonMetric\/angular-starter\/compare\/v0\.5\.0\.\.\.v0\.6\.0/
    );
  });

  it('renders custom highlights and breaking changes when provided', () => {
    const notes = buildReleaseNotes({
      tag: 'v1.0.0',
      previousTag: null,
      repoSlug: 'DagonMetric/angular-starter',
      customHighlights: '- Production v1.0 milestone\n- Automated release notes',
      commits: [
        {
          hash: 'aaaaaaa',
          shortHash: 'aaaaaaa',
          subject: 'feat(ssr)!: require explicit allowedHosts',
          body: 'BREAKING CHANGE: Production builds now require explicit allowedHosts.'
        }
      ]
    });

    assert.match(notes, /## Highlights\n\n- Production v1\.0 milestone\n- Automated release notes/);
    assert.doesNotMatch(notes, /## Summary/);
    assert.match(
      notes,
      /## Breaking Changes\n\n- \*\*ssr\*\*: Production builds now require explicit allowedHosts\. \(`aaaaaaa`\)/
    );
    assert.match(
      notes,
      /\*\*Full Changelog\*\*: https:\/\/github\.com\/DagonMetric\/angular-starter\/commits\/v1\.0\.0/
    );
  });
});
