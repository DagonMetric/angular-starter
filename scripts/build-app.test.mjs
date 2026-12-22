import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ALLOW_SEARCH_INDEXING_DEFINE_KEY,
  SITE_URL_DEFINE_KEY,
  buildNgBuildArgs,
  parseBooleanEnv,
  parseUrlEnv
} from './build-app.mjs';

describe('build-app script', () => {
  it('parses valid truthy and falsy boolean environment values', () => {
    assert.equal(parseBooleanEnv(undefined), undefined);
    assert.equal(parseBooleanEnv(''), undefined);
    assert.equal(parseBooleanEnv('   '), undefined);
    assert.equal(parseBooleanEnv('true'), true);
    assert.equal(parseBooleanEnv(' TRUE '), true);
    assert.equal(parseBooleanEnv('1'), true);
    assert.equal(parseBooleanEnv('yes'), true);
    assert.equal(parseBooleanEnv('false'), false);
    assert.equal(parseBooleanEnv('0'), false);
    assert.equal(parseBooleanEnv('No'), false);
  });

  it('throws on invalid non-empty boolean environment values', () => {
    assert.throws(() => parseBooleanEnv('maybe', 'ALLOW_SEARCH_INDEXING'), /Invalid boolean value/);
  });

  it('parses valid HTTP(S) URL environment values and strips trailing slashes', () => {
    assert.equal(parseUrlEnv(undefined), undefined);
    assert.equal(parseUrlEnv(''), undefined);
    assert.equal(parseUrlEnv('   '), undefined);
    assert.equal(parseUrlEnv('https://staging.example.com/'), 'https://staging.example.com');
    assert.equal(parseUrlEnv('  http://localhost:4200///  '), 'http://localhost:4200');
  });

  it('throws on invalid or non-HTTP(S) URL environment values', () => {
    assert.throws(() => parseUrlEnv('not-a-url', 'SITE_URL'), /Invalid URL value/);
    assert.throws(() => parseUrlEnv('ftp://example.com', 'SITE_URL'), /Invalid URL protocol/);
  });

  it('appends --define flags when ALLOW_SEARCH_INDEXING and/or SITE_URL are set', () => {
    assert.deepEqual(buildNgBuildArgs(['--configuration', 'production,static'], {}), [
      'build',
      '--configuration',
      'production,static'
    ]);

    assert.deepEqual(buildNgBuildArgs(['--configuration', 'production,static'], { ALLOW_SEARCH_INDEXING: 'false' }), [
      'build',
      '--configuration',
      'production,static',
      '--define',
      `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=false`
    ]);

    assert.deepEqual(
      buildNgBuildArgs([], { ALLOW_SEARCH_INDEXING: 'true', SITE_URL: 'https://staging.example.com/' }),
      [
        'build',
        '--define',
        `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=true`,
        '--define',
        `${SITE_URL_DEFINE_KEY}="https://staging.example.com"`
      ]
    );
  });

  it('preserves explicit CLI --define overrides without duplicating them', () => {
    const cliArgs = [
      '--define',
      `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=true`,
      `--define=${SITE_URL_DEFINE_KEY}="https://override.example.com"`
    ];
    assert.deepEqual(
      buildNgBuildArgs(cliArgs, { ALLOW_SEARCH_INDEXING: 'false', SITE_URL: 'https://staging.example.com' }),
      ['build', ...cliArgs]
    );
  });
});
