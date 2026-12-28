import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { readExtraIconNames, scanUsedMaterialIcons } from './sync-material-icons.mjs';

describe('sync-material-icons scanner', () => {
  it('returns an empty list when the source directory does not exist', () => {
    assert.deepEqual(scanUsedMaterialIcons(join(tmpdir(), 'non-existent-icons-dir-xyz')), []);
  });

  it('extracts ligatures from <mat-icon>, fontIcon attributes, icon props, and *_ICONS maps while skipping specs', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-icons-test-'));
    try {
      mkdirSync(join(tempDir, 'nested'), { recursive: true });

      writeFileSync(
        join(tempDir, 'demo.component.html'),
        [
          '<mat-icon>home</mat-icon>',
          "<mat-icon>{{ isDark() ? 'dark_mode' : 'light_mode' }}</mat-icon>",
          '<mat-icon fontIcon="settings"></mat-icon>',
          "<mat-icon [fontIcon]=\"open() ? 'expand_less' : 'expand_more'\"></mat-icon>",
          '<mat-icon>NotValidIcon</mat-icon>'
        ].join('\n'),
        'utf8'
      );

      writeFileSync(
        join(tempDir, 'nested', 'nav.config.ts'),
        [
          "export const NAV = [{ label: 'Info', icon: 'info' }];",
          "export const MODE_ICONS = { a: 'brightness_auto', b: 'check_circle' };"
        ].join('\n'),
        'utf8'
      );

      writeFileSync(
        join(tempDir, 'demo.component.spec.ts'),
        "const ignored = '<mat-icon>should_be_ignored</mat-icon>';\n",
        'utf8'
      );

      const icons = scanUsedMaterialIcons(tempDir);
      assert.deepEqual(icons, [
        'brightness_auto',
        'check_circle',
        'dark_mode',
        'expand_less',
        'expand_more',
        'home',
        'info',
        'light_mode',
        'settings'
      ]);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('reads optional project-owned extra icon names from JSON config and returns empty array when absent', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-extra-icons-test-'));
    try {
      const configPath = join(tempDir, 'material-icons.extra.json');
      assert.deepEqual(readExtraIconNames(configPath), []);

      writeFileSync(configPath, JSON.stringify({ icons: ['print', 'history', 'Invalid-Icon', 'print'] }), 'utf8');
      assert.deepEqual(readExtraIconNames(configPath), ['history', 'print']);

      writeFileSync(configPath, JSON.stringify(['search', 'cookie']), 'utf8');
      assert.deepEqual(readExtraIconNames(configPath), ['cookie', 'search']);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
