import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { applyRebrandToDir, normalizeDomain, normalizeStoragePrefix, validateOptions } from './init-project.mjs';
import { findAppearanceInitFiles } from './sync-appearance-init.mjs';

const REPO_ROOT = resolve(process.cwd());
const TARGET_FILES = [
  'package.json',
  'angular.json',
  'src/index.html',
  'src/app/config/site.config.ts',
  'src/app/config/i18n/en.ts',
  'src/app/config/i18n/my.ts',
  'public/robots.txt',
  'public/sitemap.xml',
  'README.md',
  'AGENTS.md',
  'docs/project/prd.md',
  'docs/project/team-context/status.md',
  'docs/project/team-context/roadmap.md',
  'docs/project/decisions/README.md',
  'docs/project/handoffs/README.md',
  'src/environments/environment.base.ts',
  'src/environments/environment.production.ts'
];
const EXTRA_PROJECT_DOC_DIRS = ['docs/project/decisions', 'docs/project/handoffs'];
const APPEARANCE_SOURCE_FILES = [
  'src/app/app.config.ts',
  'src/app/core/services/color-mode/color-mode.models.ts',
  'src/app/core/services/color-mode/color-mode.service.ts',
  'src/app/core/services/text-size/text-size.models.ts',
  'src/app/core/services/text-size/text-size.service.ts'
];

function createTempProjectCopy() {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-init-test-'));
  for (const relPath of [...TARGET_FILES, ...APPEARANCE_SOURCE_FILES, ...EXTRA_PROJECT_DOC_DIRS]) {
    cpSync(join(REPO_ROOT, relPath), join(tempDir, relPath), { recursive: true });
  }
  for (const fileName of findAppearanceInitFiles(join(REPO_ROOT, 'public'))) {
    cpSync(join(REPO_ROOT, 'public', fileName), join(tempDir, 'public', fileName));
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
      assert.ok(result.updatedFiles.length >= TARGET_FILES.length + 1);
      assert.equal(readFileSync(join(tempDir, 'package.json'), 'utf8'), originalPkg);
      assert.ok(
        readdirSync(join(tempDir, 'docs/project/decisions')).some((f) => f.startsWith('ADR-')),
        'dry-run must not delete starter ADR files'
      );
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
        description: "Acme's customer self-service portal.",
        descriptionMy: 'အက်ခ်မီ ဝန်ဆောင်မှု ပေါ်တယ် ဖြစ်ပါသည်။',
        domain: 'portal.acme.dev',
        org: 'Acme Corp',
        orgMy: 'အက်ခ်မီ ကော်ပိုရေးရှင်း',
        storagePrefix: 'acme:',
        clearFirebase: true,
        dryRun: false
      });

      assert.equal(result.skippedFiles.length, 0);
      assert.ok(result.updatedFiles.length >= TARGET_FILES.length + 1);

      const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf8'));
      assert.equal(pkg.name, 'acme-portal');
      assert.equal(pkg.version, '0.1.0');
      assert.equal(pkg.author, 'Acme Corp');

      const siteConfig = readFileSync(join(tempDir, 'src/app/config/site.config.ts'), 'utf8');
      assert.match(siteConfig, /storagePrefix: 'acme:'/);

      const prodEnv = readFileSync(join(tempDir, 'src/environments/environment.production.ts'), 'utf8');
      assert.match(prodEnv, /siteUrl: resolveSiteUrl\('https:\/\/portal\.acme\.dev'\)/);

      const appearanceFiles = findAppearanceInitFiles(join(tempDir, 'public'));
      assert.equal(appearanceFiles.length, 1);
      assert.match(appearanceFiles[0], /^appearance-init-[0-9A-F]{8}\.js$/);
      const appearanceInit = readFileSync(join(tempDir, 'public', appearanceFiles[0]), 'utf8');
      assert.match(appearanceInit, /'acme:color-mode'/);
      assert.match(appearanceInit, /'acme:text-size'/);

      const indexHtml = readFileSync(join(tempDir, 'src/index.html'), 'utf8');
      assert.ok(indexHtml.includes(`<script src="/${appearanceFiles[0]}" nonce="__CSP_NONCE__"></script>`));

      const enI18n = readFileSync(join(tempDir, 'src/app/config/i18n/en.ts'), 'utf8');
      assert.match(enI18n, /'site\.title': 'Acme Portal'/);
      assert.match(enI18n, /'site\.description': 'Acme\\'s customer self-service portal\.'/);
      assert.match(enI18n, /'site\.organizationName': 'Acme Corp'/);

      const myI18n = readFileSync(join(tempDir, 'src/app/config/i18n/my.ts'), 'utf8');
      assert.match(myI18n, /'site\.title': 'အက်ခ်မီ ပေါ်တယ်'/);
      assert.match(myI18n, /'site\.description': 'အက်ခ်မီ ဝန်ဆောင်မှု ပေါ်တယ် ဖြစ်ပါသည်။'/);
      assert.match(myI18n, /'site\.organizationName': 'အက်ခ်မီ ကော်ပိုရေးရှင်း'/);

      assert.equal(existsSync(join(tempDir, 'public/manifest.webmanifest')), false);

      const robots = readFileSync(join(tempDir, 'public/robots.txt'), 'utf8');
      assert.match(robots, /https:\/\/portal\.acme\.dev\/sitemap\.xml/);

      const envBase = readFileSync(join(tempDir, 'src/environments/environment.base.ts'), 'utf8');
      assert.match(envBase, /appVersion: '0\.1\.0'/);
      assert.match(envBase, /firebaseConfig: null/);

      const envProd = readFileSync(join(tempDir, 'src/environments/environment.production.ts'), 'utf8');
      assert.match(envProd, /firebaseConfig: null/);

      const readmeMd = readFileSync(join(tempDir, 'README.md'), 'utf8');
      assert.match(readmeMd, /^# Acme Portal\n\nAcme's customer self-service portal\./);
      assert.match(readmeMd, /https:\/\/portal\.acme\.dev/);
      assert.match(readmeMd, /Acme Corp/);
      assert.match(readmeMd, /docs\/project\/README\.md/);
      assert.match(readmeMd, /npm run sync:starter/);
      assert.doesNotMatch(readmeMd, /Angular Starter/);

      const agentsMd = readFileSync(join(tempDir, 'AGENTS.md'), 'utf8');
      assert.match(agentsMd, /Upstream-First Policy/);
      assert.match(agentsMd, /Acme Portal/);
      assert.match(agentsMd, /docs\/starter\/AGENTS\.starter\.md/);

      const prdMd = readFileSync(join(tempDir, 'docs/project/prd.md'), 'utf8');
      assert.match(prdMd, /# Product Requirements Document \(PRD\) — Acme Portal/);
      assert.match(prdMd, /Acme's customer self-service portal\./);
      assert.doesNotMatch(prdMd, /Angular Starter/);

      const statusMd = readFileSync(join(tempDir, 'docs/project/team-context/status.md'), 'utf8');
      assert.match(statusMd, /`v0\.1\.0` \(`acme-portal`\)/);
      assert.doesNotMatch(statusMd, /Config-Driven PWA Toggle/);

      const roadmapMd = readFileSync(join(tempDir, 'docs/project/team-context/roadmap.md'), 'utf8');
      assert.match(roadmapMd, /# Project Roadmap — Acme Portal/);

      const remainingDecisions = readdirSync(join(tempDir, 'docs/project/decisions'));
      assert.deepEqual(remainingDecisions, ['README.md']);
      const decisionsReadme = readFileSync(join(tempDir, 'docs/project/decisions/README.md'), 'utf8');
      assert.match(decisionsReadme, /No project ADRs recorded yet/);

      const remainingHandoffs = readdirSync(join(tempDir, 'docs/project/handoffs'));
      assert.deepEqual(remainingHandoffs, ['README.md']);
      const handoffsReadme = readFileSync(join(tempDir, 'docs/project/handoffs/README.md'), 'utf8');
      assert.match(handoffsReadme, /No session handoffs yet/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
