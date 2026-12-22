import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ALLOW_SEARCH_INDEXING_DEFINE_KEY, buildNgBuildArgs, parseBooleanEnv } from './build-app.mjs';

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

  it('appends --define flag when ALLOW_SEARCH_INDEXING is set', () => {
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

    assert.deepEqual(buildNgBuildArgs([], { ALLOW_SEARCH_INDEXING: 'true' }), [
      'build',
      '--define',
      `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=true`
    ]);
  });

  it('preserves explicit CLI --define override without duplicating it', () => {
    const cliArgs = ['--define', `${ALLOW_SEARCH_INDEXING_DEFINE_KEY}=true`];
    assert.deepEqual(buildNgBuildArgs(cliArgs, { ALLOW_SEARCH_INDEXING: 'false' }), ['build', ...cliArgs]);
  });
});
