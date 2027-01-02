import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import {
  applyRebrandToDir,
  normalizeDomain,
  normalizeStoragePrefix,
  resolveDefaultPackageName,
  validateOptions
} from './init-project.mjs';
import { findAppearanceInitFiles } from './sync-appearance-init.mjs';

const REPO_ROOT = resolve(process.cwd());
const CORE_APPEARANCE_FILES = [
  'src/app/core/services/color-mode/color-mode.models.ts',
  'src/app/core/services/color-mode/color-mode.service.ts',
  'src/app/core/services/text-size/text-size.models.ts',
  'src/app/core/services/text-size/text-size.service.ts'
];

function writeFixture(rootDir, relPath, content) {
  const absPath = join(rootDir, relPath);
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content, 'utf8');
}

function createTempProjectCopy() {
  const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-init-test-'));
  for (const relPath of CORE_APPEARANCE_FILES) {
    cpSync(join(REPO_ROOT, relPath), join(tempDir, relPath), { recursive: true });
  }

  writeFixture(
    tempDir,
    'package.json',
    '{\n  "name": "angular-starter",\n  "version": "0.6.0",\n  "author": "DagonMetric"\n}\n'
  );
  writeFixture(tempDir, 'angular.json', '{\n  "allowedHosts": ["angular-starter.dagonmetric.dev"]\n}\n');
  writeFixture(
    tempDir,
    'src/index.html',
    [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <title>Angular Starter</title>',
      '    <meta name="theme-color" content="#005cbb" media="(prefers-color-scheme: light)" />',
      '    <meta name="theme-color" content="#101418" media="(prefers-color-scheme: dark)" />',
      '    <script src="/appearance-init.js" nonce="__CSP_NONCE__"></script>',
      '    <!-- pwa:start -->',
      '    <!-- pwa:end -->',
      '  </head>',
      '  <body></body>',
      '</html>',
      ''
    ].join('\n')
  );
  writeFixture(tempDir, 'src/app/app.config.ts', 'export const appConfig = { providers: [] };\n');
  writeFixture(
    tempDir,
    'src/app/styles/_theme.scss',
    [
      "@use '@angular/material' as mat;",
      '',
      'html {',
      '  color-scheme: light dark;',
      '',
      '  @include mat.theme(',
      '    (',
      '      color: (',
      '        primary: mat.$azure-palette,',
      '        tertiary: mat.$blue-palette',
      '      ),',
      '      density: 0',
      '    )',
      '  );',
      '}',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/config/app-core.config.ts',
    [
      'export const APP_CORE_CONFIG_VALUE = {',
      "  appId: 'angular-starter.dagonmetric.dev',",
      "  siteTerm: 'website',",
      "  storagePrefix: 'app:',",
      "  titleKey: 'site.title',",
      "  descriptionKey: 'site.description',",
      "  defaultLanguage: 'en',",
      '  pwa: false',
      '};',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/config/i18n/en.ts',
    [
      'export const EN_TRANSLATIONS = {',
      "  'site.title': 'Angular Starter',",
      "  'site.description': 'Starter description.',",
      "  'site.organizationName': 'DagonMetric',",
      "  'site.logoAlt': 'Angular Starter'",
      '};',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/app/config/i18n/my.ts',
    [
      'export const MY_TRANSLATIONS = {',
      "  'site.title': 'အန်ဂူလာ စတက်တာ',",
      "  'site.description': 'စတက်တာ ဖော်ပြချက်။',",
      "  'site.organizationName': 'DagonMetric',",
      "  'site.logoAlt': 'အန်ဂူလာ စတက်တာ'",
      '};',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'public/robots.txt',
    'User-agent: *\nAllow: /\n\nSitemap: https://angular-starter.dagonmetric.dev/sitemap.xml\n'
  );
  writeFixture(
    tempDir,
    'public/sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset><url><loc>https://angular-starter.dagonmetric.dev/</loc></url></urlset>\n'
  );
  writeFixture(tempDir, 'README.md', '# Angular Starter\n');
  writeFixture(tempDir, 'AGENTS.md', '# Starter AGENTS\n');
  writeFixture(tempDir, 'docs/project/prd.md', '# Angular Starter PRD\n');
  writeFixture(tempDir, 'docs/project/team-context/status.md', '# Status\n- Config-Driven PWA Toggle\n');
  writeFixture(tempDir, 'docs/project/team-context/roadmap.md', '# Starter Roadmap\n');
  writeFixture(tempDir, 'docs/project/decisions/README.md', '# Starter ADRs\n');
  writeFixture(tempDir, 'docs/project/decisions/ADR-0001-starter-sample.md', '# ADR-0001\n');
  writeFixture(tempDir, 'docs/project/handoffs/README.md', '# Starter Handoffs\n');
  writeFixture(tempDir, 'docs/project/handoffs/2026-01-01-starter-handoff.md', '# Handoff\n');
  writeFixture(
    tempDir,
    'src/environments/environment.base.ts',
    [
      'export const BASE_ENVIRONMENT = {',
      "  appVersion: '0.6.0',",
      "  releaseDate: '2026-12-23T00:00:00Z',",
      '  firebaseConfig: {',
      "    apiKey: 'starter-key'",
      '  }',
      '};',
      ''
    ].join('\n')
  );
  writeFixture(
    tempDir,
    'src/environments/environment.production.ts',
    [
      'export const environment = {',
      "  siteUrl: resolveSiteUrl('https://angular-starter.dagonmetric.dev'),",
      "  gtagMeasurementId: 'G-STARTER123',",
      '  firebaseConfig: {',
      "    apiKey: 'starter-key'",
      '  }',
      '};',
      ''
    ].join('\n')
  );

  return tempDir;
}

describe('init-project CLI helpers', () => {
  it('normalizes storage prefixes and domains', () => {
    assert.equal(normalizeStoragePrefix('my-app'), 'my-app:');
    assert.equal(normalizeStoragePrefix('my-app:'), 'my-app:');
    assert.equal(normalizeDomain('https://App.Example.com/path'), 'App.Example.com');
  });

  it('derives a valid default package name from the current folder name', () => {
    assert.equal(resolveDefaultPackageName(join(REPO_ROOT, 'acme-portal')), 'acme-portal');
    assert.equal(resolveDefaultPackageName(join(REPO_ROOT, 'My Awesome App')), 'my-awesome-app');
    assert.equal(resolveDefaultPackageName(join(REPO_ROOT, '.my-app-')), 'my-app');
    assert.equal(resolveDefaultPackageName(join(REPO_ROOT, '---')), 'my-angular-app');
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
      assert.ok(result.updatedFiles.length >= 18);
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
        title: 'Acme & Co Portal',
        titleMy: 'အက်ခ်မီ ပေါ်တယ်',
        description: "Acme's $100 customer self-service portal.",
        descriptionMy: 'အက်ခ်မီ ဝန်ဆောင်မှု ပေါ်တယ် ဖြစ်ပါသည်။',
        domain: 'portal.acme.dev',
        org: 'Acme Corp',
        orgMy: 'အက်ခ်မီ ကော်ပိုရေးရှင်း',
        storagePrefix: 'acme:',
        clearFirebase: true,
        dryRun: false
      });

      assert.equal(result.skippedFiles.length, 0);
      assert.ok(result.updatedFiles.length >= 18);

      const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf8'));
      assert.equal(pkg.name, 'acme-portal');
      assert.equal(pkg.version, '0.1.0');
      assert.equal(pkg.author, 'Acme Corp');

      const appCoreConfig = readFileSync(join(tempDir, 'src/app/config/app-core.config.ts'), 'utf8');
      assert.match(appCoreConfig, /appId: 'portal\.acme\.dev'/);
      assert.match(appCoreConfig, /storagePrefix: 'acme:'/);

      const prodEnv = readFileSync(join(tempDir, 'src/environments/environment.production.ts'), 'utf8');
      assert.match(prodEnv, /siteUrl: resolveSiteUrl\('https:\/\/portal\.acme\.dev'\)/);
      assert.match(prodEnv, /gtagMeasurementId: null/);

      const appearanceFiles = findAppearanceInitFiles(join(tempDir, 'public'));
      assert.equal(appearanceFiles.length, 0);

      const indexHtml = readFileSync(join(tempDir, 'src/index.html'), 'utf8');
      assert.ok(indexHtml.includes('<title>Acme &amp; Co Portal</title>'));
      assert.ok(indexHtml.includes('<!-- appearance-init:start -->'));
      assert.ok(indexHtml.includes('<script nonce="__CSP_NONCE__">'));
      assert.match(indexHtml, /'acme:color-mode'/);
      assert.match(indexHtml, /'acme:text-size'/);

      const enI18n = readFileSync(join(tempDir, 'src/app/config/i18n/en.ts'), 'utf8');
      assert.match(enI18n, /'site\.title': 'Acme & Co Portal'/);
      assert.match(enI18n, /'site\.description': 'Acme\\'s \$100 customer self-service portal\.'/);
      assert.match(enI18n, /'site\.organizationName': 'Acme Corp'/);
      assert.match(enI18n, /'site\.logoAlt': 'Acme & Co Portal'/);

      const myI18n = readFileSync(join(tempDir, 'src/app/config/i18n/my.ts'), 'utf8');
      assert.match(myI18n, /'site\.title': 'အက်ခ်မီ ပေါ်တယ်'/);
      assert.match(myI18n, /'site\.description': 'အက်ခ်မီ ဝန်ဆောင်မှု ပေါ်တယ် ဖြစ်ပါသည်။'/);
      assert.match(myI18n, /'site\.organizationName': 'အက်ခ်မီ ကော်ပိုရေးရှင်း'/);
      assert.match(myI18n, /'site\.logoAlt': 'အက်ခ်မီ ပေါ်တယ်'/);

      assert.equal(existsSync(join(tempDir, 'public/manifest.webmanifest')), false);

      const robots = readFileSync(join(tempDir, 'public/robots.txt'), 'utf8');
      assert.match(robots, /https:\/\/portal\.acme\.dev\/sitemap\.xml/);

      const envBase = readFileSync(join(tempDir, 'src/environments/environment.base.ts'), 'utf8');
      assert.match(envBase, /appVersion: '0\.1\.0'/);
      assert.match(envBase, /firebaseConfig: null/);

      const envProd = readFileSync(join(tempDir, 'src/environments/environment.production.ts'), 'utf8');
      assert.match(envProd, /firebaseConfig: null/);

      const readmeMd = readFileSync(join(tempDir, 'README.md'), 'utf8');
      assert.match(readmeMd, /^# Acme & Co Portal\n\nAcme's \$100 customer self-service portal\./);
      assert.match(readmeMd, /https:\/\/portal\.acme\.dev/);
      assert.match(readmeMd, /Acme Corp/);
      assert.match(readmeMd, /docs\/project\/README\.md/);
      assert.match(readmeMd, /npm run sync:starter/);
      assert.doesNotMatch(readmeMd, /Angular Starter/);

      const agentsMd = readFileSync(join(tempDir, 'AGENTS.md'), 'utf8');
      assert.match(agentsMd, /Upstream-First & Anti-Duplication Policy/);
      assert.match(agentsMd, /docs\/starter\/starter-catalog\.md/);
      assert.match(agentsMd, /non-project-specific \/ common reusable/);
      assert.match(agentsMd, /Acme & Co Portal/);
      assert.match(agentsMd, /docs\/starter\/AGENTS\.starter\.md/);

      const prdMd = readFileSync(join(tempDir, 'docs/project/prd.md'), 'utf8');
      assert.match(prdMd, /# Product Requirements Document \(PRD\) — Acme & Co Portal/);
      assert.match(prdMd, /Acme's \$100 customer self-service portal\./);
      assert.match(prdMd, /## 7\. Risks & Mitigations/);
      assert.doesNotMatch(prdMd, /Angular Starter/);

      const statusMd = readFileSync(join(tempDir, 'docs/project/team-context/status.md'), 'utf8');
      assert.match(statusMd, /`v0\.1\.0` \(`acme-portal`\)/);
      assert.doesNotMatch(statusMd, /Config-Driven PWA Toggle/);

      const roadmapMd = readFileSync(join(tempDir, 'docs/project/team-context/roadmap.md'), 'utf8');
      assert.match(roadmapMd, /# Project Roadmap — Acme & Co Portal/);

      const remainingDecisions = readdirSync(join(tempDir, 'docs/project/decisions'));
      assert.deepEqual(remainingDecisions, ['README.md']);
      const decisionsReadme = readFileSync(join(tempDir, 'docs/project/decisions/README.md'), 'utf8');
      assert.match(decisionsReadme, /No project ADRs recorded yet/);

      const remainingHandoffs = readdirSync(join(tempDir, 'docs/project/handoffs'));
      assert.deepEqual(remainingHandoffs, ['README.md']);
      const handoffsReadme = readFileSync(join(tempDir, 'docs/project/handoffs/README.md'), 'utf8');
      assert.match(handoffsReadme, /No session handoffs yet/);

      // Verify explicit appId and siteTerm overrides take precedence
      applyRebrandToDir(tempDir, {
        name: 'acme-portal',
        title: 'Acme & Co Portal',
        titleMy: 'အက်ခ်မီ ပေါ်တယ်',
        domain: 'portal.acme.dev',
        appId: 'com.acme.portal',
        siteTerm: 'app',
        org: 'Acme Corp',
        orgMy: 'အက်ခ်မီ ကော်ပိုရေးရှင်း',
        storagePrefix: 'acme:',
        clearFirebase: true,
        dryRun: false
      });
      const overriddenAppCoreConfig = readFileSync(join(tempDir, 'src/app/config/app-core.config.ts'), 'utf8');
      assert.match(overriddenAppCoreConfig, /appId: 'com\.acme\.portal'/);
      assert.match(overriddenAppCoreConfig, /siteTerm: 'app'/);
      assert.equal(
        validateOptions({
          name: 'acme-portal',
          title: 'Acme Portal',
          titleMy: 'Acme Portal',
          domain: 'portal.acme.dev',
          siteTerm: /** @type {'website' | 'app'} */ ('portal'),
          org: 'Acme Corp',
          orgMy: 'Acme Corp',
          storagePrefix: 'acme:',
          clearFirebase: false,
          dryRun: true
        }).some((err) => err.includes('Invalid site term')),
        true
      );

      // Verify primaryColor + tertiaryColor rebrand updates _theme-colors.scss, _theme.scss, and index.html
      const themeRebrand = applyRebrandToDir(tempDir, {
        name: 'acme-portal',
        title: 'Acme & Co Portal',
        titleMy: 'အက်ခ်မီ ပေါ်တယ်',
        domain: 'portal.acme.dev',
        org: 'Acme Corp',
        orgMy: 'အက်ခ်မီ ကော်ပိုရေးရှင်း',
        storagePrefix: 'acme:',
        primaryColor: '#1a73e8',
        tertiaryColor: 'orange',
        clearFirebase: true,
        dryRun: false
      });
      assert.ok(themeRebrand.updatedFiles.includes('src/app/styles/_theme-colors.scss'));
      assert.ok(themeRebrand.updatedFiles.includes('src/app/styles/_theme.scss'));
      const themedScss = readFileSync(join(tempDir, 'src/app/styles/_theme.scss'), 'utf8');
      assert.match(themedScss, /@use '\.\/theme-colors' as theme-colors;/);
      assert.match(themedScss, /primary: theme-colors\.\$primary-palette,/);
      assert.match(themedScss, /tertiary: mat\.\$orange-palette/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('preserves environment.production.ts closing brace when firebaseConfig example is commented out', () => {
    const tempDir = createTempProjectCopy();
    try {
      writeFixture(
        tempDir,
        'src/environments/environment.production.ts',
        [
          'export const environment = {',
          "  siteUrl: resolveSiteUrl('https://angular-starter.dagonmetric.dev'),",
          '  allowSearchIndexing: resolveAllowSearchIndexing(true),',
          "  gtagMeasurementId: 'G-12JRG4XC8X',",
          '  firebaseConfig: null',
          '  // Uncomment to switch back to Firebase Analytics:',
          '  // firebaseConfig: {',
          "  //   apiKey: 'starter-key'",
          '  // }',
          '};',
          ''
        ].join('\n')
      );

      applyRebrandToDir(tempDir, {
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

      const envProd = readFileSync(join(tempDir, 'src/environments/environment.production.ts'), 'utf8');
      assert.match(envProd, /siteUrl: resolveSiteUrl\('https:\/\/portal\.acme\.dev'\),/);
      assert.match(envProd, /gtagMeasurementId: null,/);
      assert.match(envProd, /  \/\/ firebaseConfig: \{\n  \/\/   apiKey: 'starter-key'\n  \/\/ \}\n\};/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
