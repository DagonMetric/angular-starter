import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { BUILT_IN_PALETTE_NAMES, applyThemeColorToDir, parsePaletteInput } from './set-theme-color.mjs';
import { syncAppearanceInit } from './sync-appearance-init.mjs';
import { syncPwaFiles } from './sync-pwa.mjs';
import { syncSeoFiles } from './sync-seo-files.mjs';
import { CONFIG_FILE_NAME, LOCK_FILE_NAME, writeLockFromLocal } from './sync-starter.mjs';

const DEFAULT_SOURCE_DOMAIN = 'angular-starter.dagonmetric.dev';
const PACKAGE_NAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;
const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const VALID_SITE_TERMS = ['website', 'app'];

/**
 * @typedef {object} InitProjectOptions
 * @property {string} name
 * @property {string} title
 * @property {string} titleMy
 * @property {string} [description]
 * @property {string} [descriptionMy]
 * @property {string} domain
 * @property {string} [appId]
 * @property {'website' | 'app'} [siteTerm]
 * @property {string} org
 * @property {string} orgMy
 * @property {string} storagePrefix
 * @property {string} [primaryColor]
 * @property {string} [tertiaryColor]
 * @property {boolean} clearFirebase
 * @property {boolean} dryRun
 */

/**
 * Derives a valid default npm package name from a directory path's folder name.
 * Falls back to `'my-angular-app'` when the folder name cannot be normalized into a valid package name.
 * @param {string} [dirPath]
 * @returns {string}
 */
export function resolveDefaultPackageName(dirPath = process.cwd()) {
  const folderName = basename(resolve(dirPath));
  const normalized = folderName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');

  return PACKAGE_NAME_REGEX.test(normalized) ? normalized : 'my-angular-app';
}

/**
 * @param {string} raw
 * @returns {string}
 */
export function normalizeStoragePrefix(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'app:';
  }
  return trimmed.endsWith(':') ? trimmed : `${trimmed}:`;
}

/**
 * @param {string} raw
 * @returns {string}
 */
export function normalizeDomain(raw) {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
}

/**
 * @param {InitProjectOptions} options
 * @returns {string[]}
 */
export function validateOptions(options) {
  /** @type {string[]} */
  const errors = [];

  if (!PACKAGE_NAME_REGEX.test(options.name)) {
    errors.push(`Invalid package name "${options.name}" (use lowercase kebab-case, e.g. "my-angular-app").`);
  }
  if (!options.title.trim()) {
    errors.push('App title (--title) must not be empty.');
  }
  if (!DOMAIN_REGEX.test(options.domain)) {
    errors.push(`Invalid domain "${options.domain}" (e.g. "app.example.com").`);
  }
  if (!options.org.trim()) {
    errors.push('Organization name (--org) must not be empty.');
  }
  if (options.siteTerm !== undefined && !VALID_SITE_TERMS.includes(options.siteTerm)) {
    errors.push(`Invalid site term "${options.siteTerm}" (expected "website" or "app").`);
  }
  if (!/^[a-z0-9_-]+:$/.test(options.storagePrefix)) {
    errors.push(
      `Invalid storage prefix "${options.storagePrefix}" (use lowercase alphanumeric + ":", e.g. "my-app:").`
    );
  }
  if (options.primaryColor) {
    try {
      parsePaletteInput(options.primaryColor, { allowNone: false });
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  if (options.tertiaryColor) {
    try {
      parsePaletteInput(options.tertiaryColor, { allowNone: true });
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  return errors;
}

/**
 * @param {string} value
 * @returns {string}
 */
function escapeSingleQuotedTs(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Escapes HTML special characters for text nodes such as `<title>`.
 * @param {string} value
 * @returns {string}
 */
function escapeHtmlText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/**
 * Builds a clean, project-specific README.md replacing the starter template README.
 * @param {InitProjectOptions} options
 * @returns {string}
 */
export function buildProjectReadme(options) {
  const termPhrase = options.siteTerm === 'app' ? 'web application' : 'website';
  const description = options.description?.trim() || `${options.title} ${termPhrase} by ${options.org}.`;

  return (
    `# ${options.title}\n\n` +
    `${description}\n\n` +
    '## Overview\n\n' +
    `- **Package**: \`${options.name}\`\n` +
    `- **Organization**: ${options.org}\n` +
    `- **Production URL**: \`https://${options.domain}\`\n\n` +
    '## Documentation\n\n' +
    'See **[`docs/README.md`](./docs/README.md)** for the full documentation index:\n\n' +
    '- **[`docs/project/`](./docs/project/README.md)** — Product requirements (`prd.md`), project ADRs (`decisions/`), live status & roadmap (`team-context/`), and session handoffs (`handoffs/`).\n' +
    '- **[`docs/starter/`](./docs/starter/README.md)** — Read-only starter reference specs, core services, starter components, master layout, and guides (synced from `angular-starter` via `npm run sync:starter`).\n\n' +
    '## Getting Started\n\n' +
    '```bash\n' +
    'npm install\n' +
    'npm run ng -- serve\n' +
    '```\n\n' +
    '## Common Commands\n\n' +
    '| Command                    | Description                                                                   |\n' +
    '| -------------------------- | ----------------------------------------------------------------------------- |\n' +
    '| `npm run ng -- serve`      | Start the local Angular development server                                    |\n' +
    '| `npm run build`            | Build in Hybrid SSR mode (default)                                            |\n' +
    '| `npm run test`             | Run unit tests with Vitest                                                    |\n' +
    '| `npm run lint`             | Run ESLint across TypeScript and HTML templates                               |\n' +
    '| `npm run prettier:check`   | Check formatting with Prettier                                                |\n' +
    '| `npm run verify:docs-sync` | Verify docs/code sync, layer boundaries, and starter-owned drift              |\n' +
    '| `npm run sync:starter`     | Pull upstream starter-owned updates defined in `starter-sync.config.json`     |\n'
  );
}

/**
 * Builds a clean, AI-ready PRD template for the new project.
 * @param {InitProjectOptions} options
 * @returns {string}
 */
export function buildProjectPrd(options) {
  const termPhrase = options.siteTerm === 'app' ? 'web application' : 'website';
  const description = options.description?.trim() || `${options.title} ${termPhrase} by ${options.org}.`;

  return (
    `# Product Requirements Document (PRD) — ${options.title}\n\n` +
    `> **Product**: ${options.title} (\`https://${options.domain}\`)\n` +
    `> **Owner / Organization**: ${options.org}\n` +
    '> **Status**: Draft\n\n' +
    '## 1. Overview & Vision\n\n' +
    '<!-- Replace or expand this section with your product vision, problem statement, and goals. -->\n\n' +
    `${description}\n\n` +
    '## 2. Target Users & Personas\n\n' +
    '- **Primary Users**: <!-- TODO: Define primary target users -->\n' +
    '- **Secondary Users**: <!-- TODO: Define secondary/internal users -->\n\n' +
    '## 3. Core Functional Requirements\n\n' +
    '### 3.1 Core Feature Area\n\n' +
    '- <!-- TODO: Describe user-facing workflows, acceptance criteria, and key pages -->\n\n' +
    '## 4. Pages & Information Architecture\n\n' +
    '| Route | Purpose | Rendering Mode (`Prerender` / `Server` / `Client`) |\n' +
    '| ----- | ------- | -------------------------------------------------- |\n' +
    '| `/`   | Home    | `Prerender`                                        |\n\n' +
    '## 5. Non-Functional Requirements\n\n' +
    '- **Architecture & Starter Sync**: Follow [architecture.md](../starter/specs/architecture.md) and keep starter-owned layers read-only (`starter-sync.config.json`).\n' +
    '- **SSR & SEO**: Inherit starter SSR, canonical/hreflang, and structured data standards ([ssr-and-deployment.md](../starter/specs/ssr-and-deployment.md)).\n' +
    '- **Accessibility**: Maintain WCAG AA contrast and AXE compliance across Light and Dark modes.\n' +
    '- **Localization**: Configure supported locales and translation workflows ([i18n.md](../starter/specs/i18n.md)).\n' +
    '- **Quality Gates**: Pass `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, `npm test`, and `npm run build`.\n\n' +
    '## 6. Out of Scope / Future Milestones\n\n' +
    '- <!-- TODO: List deferred features and future roadmap items -->\n\n' +
    '## 7. Risks & Mitigations\n\n' +
    '| Risk                                       | Impact                                       | Mitigation                                                                                                                                                                                                                            |\n' +
    '| ------------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |\n' +
    '| Myanmar script clipping or poor legibility | Degraded reading UX for Myanmar (`my`) users | Use starter self-hosted `Noto Sans Myanmar` font stack and `1.75` body line-height (`src/app/styles/_typography.scss`, [ui-ux-design-system.md](../starter/specs/ui-ux-design-system.md)) verified across all text sizes and browsers. |\n'
  );
}

/**
 * Builds a clean initial team status document for the new project.
 * @param {InitProjectOptions} options
 * @param {string} dateStr
 * @returns {string}
 */
export function buildProjectStatus(options, dateStr) {
  return (
    '# Project Status (`status.md`)\n\n' +
    `> **Last Updated**: ${dateStr}\n` +
    `> **Current Version / Baseline**: \`v0.1.0\` (\`${options.name}\`)\n` +
    '> **Rule for AI Agents & Developers**: Read this file at the start of every session before making changes, and update it before opening a PR or ending a multi-step task.\n\n' +
    '## 1. Active / In-Progress Work\n\n' +
    '| Task / Feature                                                                | Owner / Agent | Branch | Status | Notes / Dependencies |\n' +
    '| ----------------------------------------------------------------------------- | ------------- | ------ | ------ | -------------------- |\n' +
    '| _(None currently active — add your task here when starting a feature branch)_ | —             | —      | —      | —                    |\n\n' +
    '## 2. Recently Completed\n\n' +
    `- **Project Initialization**: Bootstrapped \`${options.name}\` (${options.title}) from \`angular-starter\` via \`npm run init:project\`.\n\n` +
    '## 3. Up Next (Prioritized Queue)\n\n' +
    '1. Complete product requirements in [docs/project/prd.md](../prd.md).\n' +
    '2. Record product-specific ADRs (database, authentication, API contracts) in [docs/project/decisions/](../decisions/README.md).\n' +
    '3. Customize brand theme (`src/app/styles/_theme.scss`), assets (`public/`), and build domain feature pages under `src/app/pages/`.\n\n' +
    '## 4. Known Blockers & Open Questions\n\n' +
    '- _(No active blockers)_\n\n' +
    '## 5. Key Entry Points\n\n' +
    '- **Always-On AI Rules**: [AGENTS.md](../../../AGENTS.md) & [docs/starter/AGENTS.starter.md](../../starter/AGENTS.starter.md)\n' +
    '- **Full Documentation Index**: [docs/README.md](../../README.md)\n' +
    '- **Automated Drift Check**: `npm run verify:docs-sync` & `npm run sync:starter -- --check`\n'
  );
}

/**
 * Builds a clean initial milestone roadmap for the new project.
 * @param {InitProjectOptions} options
 * @returns {string}
 */
export function buildProjectRoadmap(options) {
  return (
    `# Project Roadmap — ${options.title} (\`roadmap.md\`)\n\n` +
    'High-level milestone plan for this product. Track day-to-day active tasks in [status.md](./status.md).\n\n' +
    '## Milestone 1: Foundation & Branding _(In Progress)_\n\n' +
    '- [x] Bootstrap repository from `angular-starter` via `npm run init:project`\n' +
    '- [ ] Finalize product requirements in [prd.md](../prd.md)\n' +
    '- [ ] Apply brand theme (`src/app/styles/_theme.scss`), logos, and icons (`public/`)\n' +
    '- [ ] Configure environment & deployment targets (`src/environments/`, Firebase / Cloud Run)\n\n' +
    '## Milestone 2: Core Product Features _(Planned)_\n\n' +
    '- [ ] Record product ADRs (database schema, auth, API contracts) in [decisions/](../decisions/README.md)\n' +
    '- [ ] Implement primary feature pages under `src/app/pages/` and register prerendered routes\n' +
    '- [ ] Add unit and E2E tests covering core user journeys\n\n' +
    '## Milestone 3: Launch & Production Hardening _(Planned)_\n\n' +
    '- [ ] Enable production SEO (`allowSearchIndexing: true`, verified `robots.txt` & `sitemap.xml`)\n' +
    '- [ ] Verify WCAG AA accessibility, Core Web Vitals, and SSR caching headers\n' +
    '- [ ] Tag and publish `v1.0.0` via `npm run release`\n'
  );
}

/**
 * Builds a clean, empty ADR index for the new project starting at ADR-0001.
 * @param {InitProjectOptions} options
 * @returns {string}
 */
export function buildEmptyDecisionsReadme(options) {
  return (
    '# Architecture Decision Records (`docs/project/decisions/`)\n\n' +
    `This directory is the shared **decision log ("Why")** for **${options.title}**. Record product-specific architectural, database/schema, authentication, API contract, and security decisions here starting at \`ADR-0001\`.\n\n` +
    '> For inherited starter architecture rules (white-label layers, signal state, hybrid SSR, master layout, and upstream sync), see [`docs/starter/specs/architecture.md`](../../starter/specs/architecture.md).\n\n' +
    '## ADR Index\n\n' +
    '| ID                                               | Title | Category | Status | Date |\n' +
    '| ------------------------------------------------ | ----- | -------- | ------ | ---- |\n' +
    '| _(No project ADRs recorded yet — add `ADR-0001`)_ | —     | —        | —      | —    |\n\n' +
    '## How to Add a New ADR\n\n' +
    '1. Copy [`adr-template.md`](../../starter/templates/adr-template.md) to `ADR-<NNNN>-<kebab-case-slug>.md` (e.g., `ADR-0001-database-schema.md`).\n' +
    '2. Fill in **Context**, **Considered Options**, **Decision Outcome**, **Schema / Contract Impact**, and **Consequences**.\n' +
    '3. Add a row to the **ADR Index** table above (verified automatically by `npm run verify:docs-sync`).\n' +
    '4. Reference the ADR ID in your PR description and [`status.md`](../team-context/status.md) when it impacts active work.\n'
  );
}

/**
 * Builds a clean, empty session handoffs index for the new project.
 * @returns {string}
 */
export function buildEmptyHandoffsReadme() {
  return (
    '# Session Handoffs (`docs/project/handoffs/`)\n\n' +
    'Distilled, concise handoff notes created when pausing mid-feature or completing a complex debugging/architecture session so another developer or AI agent can pick up cleanly.\n\n' +
    '## Active & Recent Handoffs\n\n' +
    '| Date | Topic | Status | Summary |\n' +
    '| ---- | ----- | ------ | ------- |\n' +
    '| _(No session handoffs yet)_ | — | — | — |\n\n' +
    '## How to Add a Handoff\n\n' +
    '1. Copy [`handoff-template.md`](../../starter/templates/handoff-template.md) to `YYYY-MM-DD-<short-topic>.md`.\n' +
    '2. Summarize decisions, changed files, verification status, and exact next steps (never paste raw chat logs).\n' +
    '3. Add a row to the table above (verified automatically by `npm run verify:docs-sync`).\n'
  );
}

/**
 * @param {string} rootDir
 * @param {InitProjectOptions} options
 * @returns {{ updatedFiles: string[]; skippedFiles: string[] }}
 */
export function applyRebrandToDir(rootDir, options) {
  /** @type {string[]} */
  const updatedFiles = [];
  /** @type {string[]} */
  const skippedFiles = [];

  /**
   * @param {string} relPath
   * @param {(content: string) => string} transform
   */
  const updateFile = (relPath, transform) => {
    const absPath = join(rootDir, relPath);
    if (!existsSync(absPath)) {
      skippedFiles.push(relPath);
      return;
    }

    const before = readFileSync(absPath, 'utf8');
    const after = transform(before);
    if (after !== before) {
      if (!options.dryRun) {
        writeFileSync(absPath, after, 'utf8');
      }
      updatedFiles.push(relPath);
    }
  };

  // 1. package.json & src/environments/environment.{base,production}.ts
  updateFile('package.json', (content) => {
    const pkg = JSON.parse(content);
    pkg.name = options.name;
    pkg.version = '0.1.0';
    pkg.author = options.org;
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });
  updateFile('src/environments/environment.base.ts', (content) => {
    let next = content.replace(/(^[ \t]*)appVersion:\s*'[^']*'/m, (_, indent) => `${indent}appVersion: '0.1.0'`);
    if (options.clearFirebase) {
      next = next.replace(/(^[ \t]*)firebaseConfig:\s*\{[^}]*\}/m, (_, indent) => `${indent}firebaseConfig: null`);
    }
    return next;
  });
  updateFile('src/environments/environment.production.ts', (content) => {
    let next = content
      .replace(
        /(^[ \t]*)siteUrl:\s*resolveSiteUrl\('[^']*'\)/m,
        (_, indent) => `${indent}siteUrl: resolveSiteUrl('https://${escapeSingleQuotedTs(options.domain)}')`
      )
      .replace(/(^[ \t]*)gtagMeasurementId:\s*'[^']*'/m, (_, indent) => `${indent}gtagMeasurementId: null`);
    if (options.clearFirebase) {
      next = next.replace(/(^[ \t]*)firebaseConfig:\s*\{[^}]*\}/m, (_, indent) => `${indent}firebaseConfig: null`);
    }
    return next;
  });

  // 2. angular.json
  updateFile('angular.json', (content) => content.replaceAll(DEFAULT_SOURCE_DOMAIN, options.domain));

  // 3. src/index.html
  updateFile('src/index.html', (content) =>
    content.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtmlText(options.title)}</title>`)
  );

  // 4. src/app/config/app-core.config.ts
  const resolvedAppId = options.appId?.trim() || options.domain;
  updateFile('src/app/config/app-core.config.ts', (content) => {
    let next = content
      .replace(/appId:\s*'[^']*'/, () => `appId: '${escapeSingleQuotedTs(resolvedAppId)}'`)
      .replace(/storagePrefix:\s*'[^']*'/, () => `storagePrefix: '${escapeSingleQuotedTs(options.storagePrefix)}'`);
    if (options.siteTerm) {
      next = next.replace(/siteTerm:\s*'[^']*'/, () => `siteTerm: '${options.siteTerm}'`);
    }
    return next;
  });

  // 4b. Apply primary/tertiary theme colors when requested (updates _theme-colors.scss & _theme.scss)
  if (options.primaryColor || options.tertiaryColor) {
    const themeResult = applyThemeColorToDir(rootDir, {
      primary: options.primaryColor,
      tertiary: options.tertiaryColor,
      dryRun: options.dryRun,
      skipSync: true
    });
    for (const relPath of themeResult.updatedFiles) {
      if (!updatedFiles.includes(relPath)) {
        updatedFiles.push(relPath);
      }
    }
    for (const relPath of themeResult.removedFiles) {
      updatedFiles.push(`${relPath} (removed)`);
    }
  }

  // 5. Sync inline anti-FOUC script in src/index.html and clean up any legacy public/appearance-init*.js files
  const appearanceResult = syncAppearanceInit(rootDir, {
    dryRun: options.dryRun,
    storagePrefixOverride: options.storagePrefix
  });
  for (const stale of appearanceResult.removedFiles) {
    updatedFiles.push(`public/${stale} (removed)`);
  }
  if (appearanceResult.updatedIndexHtml && !updatedFiles.includes('src/index.html')) {
    updatedFiles.push('src/index.html');
  }

  // 6. src/app/config/i18n/en.ts
  const descriptionEn = options.description?.trim();
  const descriptionMy = (options.descriptionMy ?? options.description)?.trim();

  updateFile('src/app/config/i18n/en.ts', (content) => {
    let next = content
      .replace(/'site\.title':\s*'[^']*'/, () => `'site.title': '${escapeSingleQuotedTs(options.title)}'`)
      .replace(
        /'site\.organizationName':\s*'[^']*'/,
        () => `'site.organizationName': '${escapeSingleQuotedTs(options.org)}'`
      )
      .replace(/'site\.logoAlt':\s*'[^']*'/, () => `'site.logoAlt': '${escapeSingleQuotedTs(options.title)}'`);
    if (descriptionEn) {
      next = next.replace(
        /'site\.description':\s*'(?:\\.|[^'\\])*'/,
        () => `'site.description': '${escapeSingleQuotedTs(descriptionEn)}'`
      );
    }
    return next;
  });

  // 7. src/app/config/i18n/my.ts
  updateFile('src/app/config/i18n/my.ts', (content) => {
    let next = content
      .replace(/'site\.title':\s*'[^']*'/, () => `'site.title': '${escapeSingleQuotedTs(options.titleMy)}'`)
      .replace(
        /'site\.organizationName':\s*'[^']*'/,
        () => `'site.organizationName': '${escapeSingleQuotedTs(options.orgMy)}'`
      )
      .replace(/'site\.logoAlt':\s*'[^']*'/, () => `'site.logoAlt': '${escapeSingleQuotedTs(options.titleMy)}'`);
    if (descriptionMy) {
      next = next.replace(
        /'site\.description':\s*'(?:\\.|[^'\\])*'/,
        () => `'site.description': '${escapeSingleQuotedTs(descriptionMy)}'`
      );
    }
    return next;
  });

  // 8. public/manifest.webmanifest & src/index.html PWA tags
  const pwaSyncResult = syncPwaFiles(rootDir, {
    dryRun: options.dryRun,
    nameOverride: options.title,
    shortNameOverride: options.title,
    descriptionOverride: descriptionEn
  });
  if (pwaSyncResult.updatedManifest || pwaSyncResult.removedManifest) {
    updatedFiles.push('public/manifest.webmanifest');
  }
  if (pwaSyncResult.updatedIndexHtml && !updatedFiles.includes('src/index.html')) {
    updatedFiles.push('src/index.html');
  }

  // 9. public/robots.txt & public/sitemap.xml
  const seoSyncResult = syncSeoFiles(rootDir, {
    siteUrl: `https://${options.domain}`,
    dryRun: options.dryRun
  });
  for (const relPath of seoSyncResult.updatedFiles) {
    updatedFiles.push(relPath);
  }
  for (const seoFile of ['public/robots.txt', 'public/sitemap.xml']) {
    if (!existsSync(join(rootDir, seoFile))) {
      skippedFiles.push(seoFile);
    }
  }

  // 10. README.md — replace starter README with a clean project-specific README
  updateFile('README.md', () => buildProjectReadme(options));

  // 11. AGENTS.md — configure derived-project context and Upstream-First policy
  updateFile('AGENTS.md', () => {
    return (
      'You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.\n\n' +
      '## Project Context\n\n' +
      `<!-- Project-specific context for ${options.title}. Shared starter rules live in docs/starter/AGENTS.starter.md. -->\n\n` +
      `- **Project**: ${options.title} (\`${options.name}\`, \`https://${options.domain}\`, owned by ${options.org}).\n` +
      '- **Overview & Stack**: See `README.md`, `package.json`, and `angular.json` for dependencies, scripts, and SSR/prerendering setup.\n' +
      '- **Assets**: Place source media/brand assets in `media-files/` and served static assets in `public/`.\n' +
      '- **Documentation Split**: Put all product-specific docs under `docs/project/` (`prd.md`, `decisions/`, `team-context/`, `handoffs/`). Treat `docs/starter/` as read-only.\n' +
      `- **Custom Scripts**: Place project-specific Node/build scripts and their tests under \`scripts/${options.name}/\` so they stay cleanly separated from starter-owned scripts in \`scripts/\`.\n` +
      `- **Custom AI Skills**: Place project-specific skills directly under \`.agents/skills/${options.name}-<skill-name>/SKILL.md\` so AI agents auto-discover them without colliding with starter skills.\n\n` +
      '## Upstream-First & Anti-Duplication Policy (Mandatory)\n\n' +
      '- **Check Starter Catalog First (No Duplicate Implementations)**: Before creating any new service, component, pipe, directive, DI token, utility, interceptor, layout feature, SCSS mixin, generic i18n key, or Express SSR middleware, inspect [docs/starter/starter-catalog.md](./docs/starter/starter-catalog.md) and reuse what `angular-starter` already provides.\n' +
      '- **DO NOT directly edit, fork, or clone starter-owned files**: Treat every path listed under `include` in `starter-sync.config.json` (`src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, starter middleware under `src/server/middleware/`, `docs/starter/`, starter skills, starter scripts) as **read-only**.\n' +
      '- **New Common Reusable Code & Starter Changes Go Upstream First**: Whenever you need (a) a bug fix, modification, or new reusable feature in existing starter code, OR (b) a brand-new **non-project-specific / common reusable** service, component, pipe, directive, utility, layout capability, SCSS mixin, or middleware, **do NOT implement it in this derived project** — stop and notify the user to implement it in `angular-starter` upstream first, then pull it here with `npm run sync:starter`.\n' +
      '- **No Workarounds in `hybridReview` Files or `scripts/' +
      options.name +
      '/`**: Never use `hybridReview` files (`src/server.ts`, `firebase.json`, `src/app/app.config.ts`, `_fonts.scss`, `.github/workflows/*`) or `scripts/' +
      options.name +
      '/` to add wrapper middleware, header overrides, or generic build/SEO/SSR/CSP/caching/a11y optimizations that belong in `angular-starter` — stop and report them for upstream fixes first (enforced by `npm run sync:starter -- --check`).\n' +
      '- **Implement Locally ONLY for Project-Specific Code**: Author code directly in this repository only for strictly project-specific / domain-specific features (business pages, domain services/UI, `src/app/config/` brand settings & overlays, brand assets/themes, `docs/project/`, `scripts/' +
      options.name +
      '/`, `.agents/skills/' +
      options.name +
      '-*/`).\n' +
      '- Verify zero local drift on starter-owned files with `npm run sync:starter -- --check`.\n\n' +
      '## Shared Starter Engineering Rules\n\n' +
      'Follow all reusable architecture, Angular, TypeScript, SSR, accessibility, upstream-first sync, team workflow, release, and verification rules in [docs/starter/AGENTS.starter.md](./docs/starter/AGENTS.starter.md).\n'
    );
  });

  // 12. Reset docs/project/ from starter content to clean, AI-ready templates
  const todayStr = new Date().toISOString().slice(0, 10);
  updateFile('docs/project/prd.md', () => buildProjectPrd(options));
  updateFile('docs/project/team-context/status.md', () => buildProjectStatus(options, todayStr));
  updateFile('docs/project/team-context/roadmap.md', () => buildProjectRoadmap(options));
  updateFile('docs/project/decisions/README.md', () => buildEmptyDecisionsReadme(options));
  updateFile('docs/project/handoffs/README.md', () => buildEmptyHandoffsReadme());

  const decisionsDir = join(rootDir, 'docs', 'project', 'decisions');
  if (existsSync(decisionsDir)) {
    for (const entry of readdirSync(decisionsDir)) {
      if (/^ADR-\d{4}-.+\.md$/.test(entry)) {
        if (!options.dryRun) {
          rmSync(join(decisionsDir, entry), { force: true });
        }
        updatedFiles.push(`docs/project/decisions/${entry} (removed)`);
      }
    }
  }

  const handoffsDir = join(rootDir, 'docs', 'project', 'handoffs');
  if (existsSync(handoffsDir)) {
    for (const entry of readdirSync(handoffsDir)) {
      if (entry.endsWith('.md') && entry !== 'README.md') {
        if (!options.dryRun) {
          rmSync(join(handoffsDir, entry), { force: true });
        }
        updatedFiles.push(`docs/project/handoffs/${entry} (removed)`);
      }
    }
  }

  // 13. Write initial starter-sync.lock.json baseline when starter-sync.config.json is present
  if (existsSync(join(rootDir, CONFIG_FILE_NAME))) {
    writeLockFromLocal(rootDir, { dryRun: options.dryRun });
    updatedFiles.push(LOCK_FILE_NAME);
  }

  return { updatedFiles, skippedFiles };
}

function printHelp() {
  process.stdout.write(`Usage: npm run init:project -- [options]

Rebrand this white-label Angular SSR starter into a new project.
Run without flags for interactive prompts, or pass flags for non-interactive mode.

Options:
  --name <kebab-case>        Package name in package.json (e.g. my-app)
  --title <text>             English application title (e.g. "My App")
  --title-my <text>          Myanmar application title (defaults to --title)
  --description <text>       English site description for README, SEO & PWA manifest (optional)
  --description-my <text>    Myanmar site description (defaults to --description)
  --domain <hostname>        Production domain without protocol (e.g. my-app.example.com)
  --app-id <id>              Application ID in app-core.config.ts (default: <domain>)
  --site-term <website|app>  Site terminology used in copy & {{siteTerm}} placeholders (default: "website")
  --org <text>               English organization / author name (e.g. "Acme Corp")
  --org-my <text>            Myanmar organization name (defaults to --org)
  --storage-prefix <prefix:> LocalStorage/cookie prefix (default: "<name>:")
  --primary-color <value>    Primary theme hex color (e.g. "#1a73e8") or M3 palette (e.g. "azure")
  --tertiary-color <value>   Tertiary theme hex color, M3 palette, or "none" to omit
  --clear-firebase           Reset firebaseConfig in environment.base.ts to null
  --dry-run                  Preview files that would change without modifying disk
  -h, --help                 Show this help message
`);
}

async function runCli() {
  const { values } = parseArgs({
    options: {
      name: { type: 'string' },
      title: { type: 'string' },
      'title-my': { type: 'string' },
      description: { type: 'string' },
      'description-my': { type: 'string' },
      domain: { type: 'string' },
      'app-id': { type: 'string' },
      'site-term': { type: 'string' },
      org: { type: 'string' },
      'org-my': { type: 'string' },
      'storage-prefix': { type: 'string' },
      'primary-color': { type: 'string' },
      'tertiary-color': { type: 'string' },
      'clear-firebase': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false }
    }
  });

  if (values.help) {
    printHelp();
    return;
  }

  const hasNonInteractiveFlags = Boolean(values.name || values.title || values.domain || values.org);

  /** @type {InitProjectOptions} */
  let options;

  if (hasNonInteractiveFlags) {
    const name = (values.name ?? '').trim();
    const title = (values.title ?? '').trim();
    const titleMy = (values['title-my'] ?? title).trim();
    const description = (values.description ?? '').trim() || undefined;
    const descriptionMy = (values['description-my'] ?? description ?? '').trim() || undefined;
    const domain = normalizeDomain(values.domain ?? '');
    const appId = (values['app-id'] ?? domain).trim() || domain;
    const siteTermRaw = (values['site-term'] ?? '').trim().toLowerCase();
    const siteTerm = siteTermRaw ? /** @type {'website' | 'app'} */ (siteTermRaw) : undefined;
    const org = (values.org ?? '').trim();
    const orgMy = (values['org-my'] ?? org).trim();
    const storagePrefix = normalizeStoragePrefix(values['storage-prefix'] ?? `${name}:`);
    const primaryColor = (values['primary-color'] ?? '').trim() || undefined;
    const tertiaryColor = (values['tertiary-color'] ?? '').trim() || undefined;

    options = {
      name,
      title,
      titleMy,
      description,
      descriptionMy,
      domain,
      appId,
      siteTerm,
      org,
      orgMy,
      storagePrefix,
      primaryColor,
      tertiaryColor,
      clearFirebase: Boolean(values['clear-firebase']),
      dryRun: Boolean(values['dry-run'])
    };
  } else {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const ask = async (label, fallback) => {
        const answer = (await rl.question(`${label} (${fallback}): `)).trim();
        return answer || fallback;
      };

      const defaultName = resolveDefaultPackageName(process.cwd());
      const name = await ask('Package name (kebab-case)', defaultName);
      const title = await ask('English app title', 'My Angular App');
      const titleMy = await ask('Myanmar app title', title);
      const descriptionAnswer = (await rl.question('English site description (optional, enter to skip): ')).trim();
      const description = descriptionAnswer || undefined;
      const descriptionMy = description ? await ask('Myanmar site description', description) : undefined;
      const domain = normalizeDomain(await ask('Production domain', `${name}.example.com`));
      const appId = await ask('App ID', domain);
      const siteTerm = /** @type {'website' | 'app'} */ (
        (await ask('Site terminology (website | app)', 'website')).toLowerCase()
      );
      const org = await ask('Organization / author name (EN)', 'My Organization');
      const orgMy = await ask('Organization name (MY)', org);
      const storagePrefix = normalizeStoragePrefix(await ask('Storage key prefix', `${name}:`));
      process.stdout.write(`Built-in M3 palettes: ${BUILT_IN_PALETTE_NAMES.join(', ')}\n`);
      const primaryColorAnswer = (
        await rl.question('Theme primary color (hex e.g. #1a73e8 or M3 palette e.g. azure, enter to keep current): ')
      ).trim();
      const primaryColor = primaryColorAnswer || undefined;
      const tertiaryColorAnswer = (
        await rl.question('Theme tertiary color (hex, M3 palette, "none", or enter for auto/keep): ')
      ).trim();
      const tertiaryColor = tertiaryColorAnswer || undefined;
      const clearFirebaseAnswer = await ask('Clear starter firebaseConfig to null? (y/N)', 'N');

      options = {
        name,
        title,
        titleMy,
        description,
        descriptionMy,
        domain,
        appId,
        siteTerm,
        org,
        orgMy,
        storagePrefix,
        primaryColor,
        tertiaryColor,
        clearFirebase: clearFirebaseAnswer.toLowerCase() === 'y',
        dryRun: Boolean(values['dry-run'])
      };
    } finally {
      rl.close();
    }
  }

  const errors = validateOptions(options);
  if (errors.length > 0) {
    for (const err of errors) {
      process.stderr.write(`[init:project] Error: ${err}\n`);
    }
    process.exitCode = 1;
    return;
  }

  const rootDir = resolve(process.cwd());
  const { updatedFiles, skippedFiles } = applyRebrandToDir(rootDir, options);
  const modeLabel = options.dryRun ? '[init:project] DRY RUN — would update' : '[init:project] Updated';

  process.stdout.write(`${modeLabel} ${updatedFiles.length} file(s):\n`);
  for (const file of updatedFiles) {
    process.stdout.write(`  - ${file}\n`);
  }

  if (skippedFiles.length > 0) {
    process.stdout.write(`[init:project] Skipped missing file(s): ${skippedFiles.join(', ')}\n`);
  }

  if (!options.dryRun) {
    process.stdout.write(
      '\nNext steps:\n' +
        '  1. Run `npm install` to refresh package-lock.json\n' +
        '  2. Swap brand palettes in src/app/styles/_theme.scss and icons in public/\n' +
        '  3. Fill in your product requirements in docs/project/prd.md and add ADRs in docs/project/decisions/\n' +
        '  4. Run `npm run verify:docs-sync && npm run sync:starter -- --check && npm run lint && npm test`\n'
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((error) => {
    process.stderr.write(`[init:project] ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
