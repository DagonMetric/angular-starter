import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { applyRebrandToDir, normalizeDomain, normalizeStoragePrefix, validateOptions } from './init-project.mjs';

const REPO_ROOT = resolve(process.cwd());
const TARGET_FILES = [
  'package.json',
  'angular.json',
  'src/index.html',
  'src/app/config/site.config.ts',
  'public/appearance-init.js',
  'src/app/config/i18n/en.ts',
  'src/app/config/i18n/my.ts',
  'public/manifest.webmanifest',
  'public/robots.txt',
  'public/sitemap.xml',
  'README.md',
  'src/environments/environment.base.ts'
];

function createTempProjectCopy() {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-init-test-'));
  for (const relPath of TARGET_FILES) {
    cpSync(join(REPO_ROOT, relPath), join(tempDir, relPath), { recursive: true });
  }
  return tempDir;
}

describe('init-project CLI helpers', () => {
  it('normalizes storage prefixes and domains', () => {
    assert.equal(normalizeStoragePrefix('my-app'), 'my-app:');
    assert.equal(normalizeStoragePrefix('my-app:'), 'my-app:');
    assert.equal(normalizeDomain('https://App.Example.com/path'), 'App.Example.com');
  });

  it('validates invalid options cleanly', () => {
    const errors = validateOptions({
      name: 'Invalid Name!',
      title: '',
      titleMy: '',
      domain: 'not-a-domain',
      org: '',
      orgMy: '',
      storagePrefix: 'BAD PREFIX',
      clearFirebase: false,
      dryRun: true
    });
    assert.equal(errors.length, 5);
  });

  it('previews changes in dry-run mode without modifying files on disk', () => {
    const tempDir = createTempProjectCopy();
    try {
      const originalPkg = readFileSync(join(tempDir, 'package.json'), 'utf8');
      const result = applyRebrandToDir(tempDir, {
        name: 'acme-portal',
        title: 'Acme Portal',
        titleMy: 'အက်ခ်မီ ပေါ်တယ်',
        domain: 'portal.acme.dev',
        org: 'Acme Corp',
        orgMy: 'အက်ခ်မီ ကော်ပိုရေးရှင်း',
        storagePrefix: 'acme:',
        clearFirebase: true,
        dryRun: true
      });

      assert.equal(result.skippedFiles.length, 0);
      assert.equal(result.updatedFiles.length, TARGET_FILES.length);
      assert.equal(readFileSync(join(tempDir, 'package.json'), 'utf8'), originalPkg);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('rebrands all target files and keeps storagePrefix synchronized', () => {
    const tempDir = createTempProjectCopy();
    try {
      const result = applyRebrandToDir(tempDir, {
        name: 'acme-portal',
        title: 'Acme Portal',
        titleMy: 'အက်ခ်မီ ပေါ်တယ်',
        domain: 'portal.acme.dev',
        org: 'Acme Corp',
        orgMy: 'အက်ခ်မီ ကော်ပိုရေးရှင်း',
        storagePrefix: 'acme:',
        clearFirebase: true,
        dryRun: false
      });

      assert.equal(result.skippedFiles.length, 0);
      assert.equal(result.updatedFiles.length, TARGET_FILES.length);

      const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf8'));
      assert.equal(pkg.name, 'acme-portal');
      assert.equal(pkg.version, '0.1.0');
      assert.equal(pkg.author, 'Acme Corp');

      const siteConfig = readFileSync(join(tempDir, 'src/app/config/site.config.ts'), 'utf8');
      assert.match(siteConfig, /siteUrl: 'https:\/\/portal\.acme\.dev'/);
      assert.match(siteConfig, /storagePrefix: 'acme:'/);

      const appearanceInit = readFileSync(join(tempDir, 'public/appearance-init.js'), 'utf8');
      assert.match(appearanceInit, /var prefix = 'acme:';/);

      const enI18n = readFileSync(join(tempDir, 'src/app/config/i18n/en.ts'), 'utf8');
      assert.match(enI18n, /'site\.title': 'Acme Portal'/);
      assert.match(enI18n, /'site\.organizationName': 'Acme Corp'/);

      const myI18n = readFileSync(join(tempDir, 'src/app/config/i18n/my.ts'), 'utf8');
      assert.match(myI18n, /'site\.title': 'အက်ခ်မီ ပေါ်တယ်'/);
      assert.match(myI18n, /'site\.organizationName': 'အက်ခ်မီ ကော်ပိုရေးရှင်း'/);

      const manifest = JSON.parse(readFileSync(join(tempDir, 'public/manifest.webmanifest'), 'utf8'));
      assert.equal(manifest.name, 'Acme Portal');
      assert.equal(manifest.short_name, 'Acme Portal');

      const robots = readFileSync(join(tempDir, 'public/robots.txt'), 'utf8');
      assert.match(robots, /https:\/\/portal\.acme\.dev\/sitemap\.xml/);

      const envBase = readFileSync(join(tempDir, 'src/environments/environment.base.ts'), 'utf8');
      assert.match(envBase, /firebaseConfig: null/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
