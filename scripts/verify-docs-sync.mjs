import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import ts from 'typescript';

import { syncAnalyticsProviders } from './sync-analytics.mjs';
import { syncAppearanceInit } from './sync-appearance-init.mjs';
import {
  EXTRA_ICONS_CONFIG_PATH,
  FONT_OUTPUT_PATH,
  MANIFEST_PATH,
  SRC_APP_DIR,
  readExtraIconNames,
  scanUsedMaterialIcons
} from './sync-material-icons.mjs';
import { syncPwaFiles } from './sync-pwa.mjs';
import { resolveEnvironmentSiteUrl, syncSeoFiles } from './sync-seo-files.mjs';
import {
  CONFIG_FILE_NAME,
  LOCK_FILE_NAME,
  checkDerivedProjectWorkarounds,
  checkStarterDrift,
  loadSyncConfig
} from './sync-starter.mjs';

const ROOT = process.cwd();
const SRC_SERVICES_DIR = join(ROOT, 'src', 'app', 'core', 'services');
const SRC_SHARED_COMPONENTS_DIR = join(ROOT, 'src', 'app', 'shared', 'components');
const DOCS_DIR = join(ROOT, 'docs');
const STARTER_DOCS_DIR = join(DOCS_DIR, 'starter');
const PROJECT_DOCS_DIR = join(DOCS_DIR, 'project');

/** @type {string[]} */
const errors = [];

/** @param {string} message */
function fail(message) {
  errors.push(message);
}

/** @param {string} dir @returns {string[]} */
function listSubdirs(dir) {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir)
    .filter((entry) => statSync(join(dir, entry)).isDirectory())
    .sort();
}

/** @param {string} dir @param {string} ext @returns {string[]} */
function walkFiles(dir, ext) {
  /** @type {string[]} */
  const results = [];
  if (!existsSync(dir)) {
    return results;
  }
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkFiles(full, ext));
    } else if (entry.endsWith(ext)) {
      results.push(full);
    }
  }
  return results.sort();
}

/** @param {string} filePath */
function parseSourceFile(filePath) {
  const content = readFileSync(filePath, 'utf8');
  return ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

/**
 * Extracts exported symbols, public class members, and inject() tokens from a TS file.
 * @param {string} filePath
 */
function analyzeTsFile(filePath) {
  const sf = parseSourceFile(filePath);
  /** @type {string[]} */
  const exportsList = [];
  /** @type {string[]} */
  const publicMembers = [];
  /** @type {string[]} */
  const injectedTokens = [];
  /** @type {string[]} */
  const imports = [];
  /** @type {Record<string, string>} */
  const stringConsts = {};

  /** @param {ts.Node} node */
  function hasExportModifier(node) {
    if (!ts.canHaveModifiers(node)) {
      return false;
    }
    return (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  }

  /** @param {ts.Node} node */
  function isPrivateOrProtected(node) {
    if (!ts.canHaveModifiers(node)) {
      return false;
    }
    return (ts.getModifiers(node) ?? []).some(
      (m) => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword
    );
  }

  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      imports.push(node.moduleSpecifier.text);
    }

    if (ts.isClassDeclaration(node) && node.name && hasExportModifier(node)) {
      exportsList.push(node.name.text);
      for (const member of node.members) {
        if (ts.isPropertyDeclaration(member) && ts.isIdentifier(member.name)) {
          if (!isPrivateOrProtected(member)) {
            publicMembers.push(member.name.text);
          }
          if (member.initializer && ts.isCallExpression(member.initializer)) {
            const expr = member.initializer.expression;
            if (ts.isIdentifier(expr) && expr.text === 'inject' && member.initializer.arguments.length > 0) {
              const firstArg = member.initializer.arguments[0];
              if (ts.isIdentifier(firstArg)) {
                injectedTokens.push(firstArg.text);
              }
            }
          }
        } else if (ts.isMethodDeclaration(member) && ts.isIdentifier(member.name) && !isPrivateOrProtected(member)) {
          publicMembers.push(member.name.text);
        }
      }
    }

    if (
      (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isFunctionDeclaration(node)) &&
      node.name &&
      hasExportModifier(node)
    ) {
      exportsList.push(node.name.text);
    }

    if (ts.isVariableStatement(node) && hasExportModifier(node)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          exportsList.push(decl.name.text);
          if (decl.initializer && ts.isStringLiteral(decl.initializer)) {
            stringConsts[decl.name.text] = decl.initializer.text;
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);
  return { exportsList, publicMembers, injectedTokens, imports, stringConsts };
}

/** @param {string} specFilePath @returns {number} */
function countItTests(specFilePath) {
  const sf = parseSourceFile(specFilePath);
  let count = 0;

  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'it') {
      count += 1;
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return count;
}

/** @param {string} markdown @returns {number} */
function countMarkdownTestRows(markdown) {
  // Count table rows starting with "| <number> |"
  const matches = markdown.match(/^\|\s*\d+\s*\|/gm);
  return matches ? matches.length : 0;
}

/** @returns {string | null} */
function resolveDocsServicesDir() {
  const servicesDir = join(STARTER_DOCS_DIR, 'services');
  if (!existsSync(servicesDir)) {
    fail('Missing services docs directory at docs/starter/services/.');
    return null;
  }
  return servicesDir;
}

// ============================================================================
// Suite 1 & 2: Core Services Structure, Exported API, DI Tokens & Test Matrix
// ============================================================================
function verifyCoreServices() {
  /** @type {Record<string, string>} */
  const allQueryParamConsts = {};

  const docsServicesDir = resolveDocsServicesDir();
  if (!docsServicesDir) {
    return allQueryParamConsts;
  }

  const docsServicesRel = relative(ROOT, docsServicesDir).replaceAll('\\', '/');
  const codeServices = listSubdirs(SRC_SERVICES_DIR);
  const docServices = listSubdirs(docsServicesDir);
  const indexPath = join(docsServicesDir, 'README.md');
  const indexContent = existsSync(indexPath) ? readFileSync(indexPath, 'utf8') : '';

  if (!existsSync(indexPath)) {
    fail(`Missing ${docsServicesRel}/README.md index file.`);
  }

  for (const docService of docServices) {
    if (!codeServices.includes(docService)) {
      fail(
        `Orphaned service doc folder ${docsServicesRel}/${docService}/ has no matching src/app/core/services/${docService}/ folder.`
      );
    }
  }

  for (const serviceName of codeServices) {
    const codeDir = join(SRC_SERVICES_DIR, serviceName);
    const docDir = join(docsServicesDir, serviceName);

    if (!existsSync(docDir)) {
      fail(`Missing docs folder ${docsServicesRel}/${serviceName}/ for service src/app/core/services/${serviceName}/.`);
      continue;
    }

    if (!indexContent.includes(`./${serviceName}/README.md`)) {
      fail(`${docsServicesRel}/README.md does not link to ./${serviceName}/README.md.`);
    }

    const readmePath = join(docDir, 'README.md');
    const testSpecPath = join(docDir, 'test-spec.md');
    const aiPromptPath = join(docDir, 'ai-prompt.md');

    for (const requiredDoc of [readmePath, testSpecPath, aiPromptPath]) {
      if (!existsSync(requiredDoc)) {
        fail(`Missing required doc file: ${relative(ROOT, requiredDoc)}`);
      }
    }

    if (!existsSync(readmePath) || !existsSync(testSpecPath) || !existsSync(aiPromptPath)) {
      continue;
    }

    const readme = readFileSync(readmePath, 'utf8');
    const testSpec = readFileSync(testSpecPath, 'utf8');
    const aiPrompt = readFileSync(aiPromptPath, 'utf8');

    const tsFiles = walkFiles(codeDir, '.ts');
    const implFiles = tsFiles.filter((f) => !f.endsWith('.spec.ts'));
    const specFiles = tsFiles.filter((f) => f.endsWith('.spec.ts'));

    for (const implFile of implFiles) {
      const { exportsList, publicMembers, injectedTokens, stringConsts } = analyzeTsFile(implFile);
      Object.assign(allQueryParamConsts, stringConsts);

      const relImpl = relative(ROOT, implFile).replaceAll('\\', '/');

      for (const symbol of [...exportsList, ...publicMembers]) {
        if (!readme.includes(symbol)) {
          fail(
            `[${serviceName}] Exported/public symbol "${symbol}" in ${relImpl} is not documented in ${docsServicesRel}/${serviceName}/README.md.`
          );
        }
        if (!aiPrompt.includes(symbol)) {
          fail(
            `[${serviceName}] Exported/public symbol "${symbol}" in ${relImpl} is missing from ${docsServicesRel}/${serviceName}/ai-prompt.md.`
          );
        }
      }

      for (const token of injectedTokens) {
        if (!readme.includes(token)) {
          fail(
            `[${serviceName}] Injected dependency "${token}" in ${relImpl} is not documented in ${docsServicesRel}/${serviceName}/README.md.`
          );
        }
        if (!aiPrompt.includes(token)) {
          fail(
            `[${serviceName}] Injected dependency "${token}" in ${relImpl} is missing from ${docsServicesRel}/${serviceName}/ai-prompt.md.`
          );
        }
      }
    }

    const totalItTests = specFiles.reduce((sum, sf) => sum + countItTests(sf), 0);
    const documentedRows = countMarkdownTestRows(testSpec);
    if (totalItTests !== documentedRows) {
      fail(
        `[${serviceName}] Unit test count mismatch: spec files contain ${String(totalItTests)} it() tests, but ${docsServicesRel}/${serviceName}/test-spec.md documents ${String(documentedRows)} numbered test rows.`
      );
    }
  }

  return allQueryParamConsts;
}

// ============================================================================
// Suite 3: Query Params & Anti-FOUC Contract (src/index.html)
// ============================================================================
/** @param {Record<string, string>} queryParamConsts */
function verifyIndexHtmlContract(queryParamConsts) {
  const indexHtmlPath = join(ROOT, 'src', 'index.html');
  if (!existsSync(indexHtmlPath)) {
    return;
  }

  let antiFoucSource = readFileSync(indexHtmlPath, 'utf8');
  try {
    const syncResult = syncAppearanceInit(ROOT, { check: true });
    antiFoucSource = syncResult.content;
    if (!syncResult.inSync) {
      for (const issue of syncResult.issues) {
        fail(`${issue} Run "npm run sync:appearance-init" to regenerate.`);
      }
    }
  } catch (error) {
    fail(`Anti-FOUC script verification failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  const colorModeParam = queryParamConsts['COLOR_MODE_QUERY_PARAM'];
  const textSizeParam = queryParamConsts['TEXT_SIZE_QUERY_PARAM'];

  if (colorModeParam && !antiFoucSource.includes(`'${colorModeParam}'`)) {
    fail(`Anti-FOUC script does not reference COLOR_MODE_QUERY_PARAM ('${colorModeParam}').`);
  }
  if (textSizeParam && !antiFoucSource.includes(`'${textSizeParam}'`)) {
    fail(`Anti-FOUC script does not reference TEXT_SIZE_QUERY_PARAM ('${textSizeParam}').`);
  }

  // Verify production siteUrl consistency across public/robots.txt and public/sitemap.xml
  try {
    const seoSyncResult = syncSeoFiles(ROOT, { check: true });
    if (!seoSyncResult.inSync) {
      for (const issue of seoSyncResult.issues) {
        fail(`${issue} Run "npm run sync:seo-files" to synchronize.`);
      }
    }
  } catch (error) {
    fail(`SEO files verification failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Verify angular.json security.allowedHosts includes the production environment siteUrl hostname
  const angularJsonPath = join(ROOT, 'angular.json');
  if (existsSync(angularJsonPath)) {
    try {
      const prodSiteUrl = resolveEnvironmentSiteUrl(ROOT, 'production');
      const prodHost = new URL(prodSiteUrl).hostname;
      const angularJson = JSON.parse(readFileSync(angularJsonPath, 'utf8'));
      const allowedHosts = angularJson?.projects?.app?.architect?.build?.options?.security?.allowedHosts;
      if (!Array.isArray(allowedHosts) || !allowedHosts.includes(prodHost)) {
        fail(
          `angular.json projects.app.architect.build.options.security.allowedHosts must include production siteUrl hostname "${prodHost}".`
        );
      }
    } catch (error) {
      fail(`angular.json allowedHosts verification failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Verify PWA manifest and index.html PWA tags match APP_CORE_CONFIG.pwa and default i18n dictionary
  try {
    const pwaSyncResult = syncPwaFiles(ROOT, { check: true });
    if (!pwaSyncResult.inSync) {
      for (const issue of pwaSyncResult.issues) {
        fail(`${issue} Run "npm run sync:pwa" to synchronize.`);
      }
    }
  } catch (error) {
    fail(`PWA sync verification failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Verify app.config.ts analytics providers match environment.production.ts
  try {
    const analyticsSyncResult = syncAnalyticsProviders(ROOT, { check: true });
    if (!analyticsSyncResult.inSync) {
      for (const issue of analyticsSyncResult.issues) {
        fail(`${issue} Run "npm run sync:analytics" to synchronize.`);
      }
    }
  } catch (error) {
    fail(`Analytics sync verification failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Extracts GitHub-style heading anchor slugs from a markdown file.
 * @param {string} filePath
 * @param {Map<string, Set<string>>} cache
 * @returns {Set<string>}
 */
function getMarkdownAnchors(filePath, cache) {
  const cached = cache.get(filePath);
  if (cached) {
    return cached;
  }
  const stripped = readFileSync(filePath, 'utf8').replace(/```[\s\S]*?```/g, '');
  /** @type {Set<string>} */
  const anchors = new Set();
  /** @type {Map<string, number>} */
  const counts = new Map();

  for (const line of stripped.split(/\r?\n/)) {
    const headingMatch = /^#{1,6}\s+(.+)$/.exec(line);
    if (!headingMatch) {
      continue;
    }
    const base = headingMatch[1]
      .toLowerCase()
      .replace(/`/g, '')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
    if (!base) {
      continue;
    }
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    anchors.add(seen === 0 ? base : `${base}-${String(seen)}`);
  }

  cache.set(filePath, anchors);
  return anchors;
}

// ============================================================================
// Suite 4: Project-Wide Markdown Relative Links, Anchors & File Path Checks
// ============================================================================
function verifyMarkdownLinksAndPaths() {
  const isDerivedProject = existsSync(join(ROOT, LOCK_FILE_NAME));
  const skillFiles = listSubdirs(join(ROOT, '.agents', 'skills'))
    .map((dir) => join(ROOT, '.agents', 'skills', dir, 'SKILL.md'))
    .filter((f) => existsSync(f));
  const githubMdFiles = existsSync(join(ROOT, '.github'))
    ? readdirSync(join(ROOT, '.github'))
        .filter((name) => name.endsWith('.md'))
        .map((name) => join(ROOT, '.github', name))
    : [];
  const mdFiles = [
    ...walkFiles(DOCS_DIR, '.md'),
    join(ROOT, 'README.md'),
    join(ROOT, 'AGENTS.md'),
    join(ROOT, 'CLAUDE.md'),
    join(ROOT, 'GEMINI.md'),
    ...githubMdFiles,
    ...skillFiles
  ].filter((f) => existsSync(f));

  /** @type {Map<string, Set<string>>} */
  const anchorCache = new Map();
  const linkRegex = /\[[^\]]*\]\(([^)]+)\)/g;
  const codePathRegex = /`((?:src|docs|scripts|\.github|\.agents)\/[a-zA-Z0-9._/-]+\.[a-zA-Z0-9]+)`/g;

  for (const mdFile of mdFiles) {
    const content = readFileSync(mdFile, 'utf8');
    const relMd = relative(ROOT, mdFile).replaceAll('\\', '/');
    const baseDir = dirname(mdFile);

    // Strip fenced code blocks when checking prose links
    const withoutCodeBlocks = content.replace(/```[\s\S]*?```/g, '');

    for (const match of withoutCodeBlocks.matchAll(linkRegex)) {
      const rawTarget = match[1].trim();
      if (
        rawTarget.startsWith('http://') ||
        rawTarget.startsWith('https://') ||
        rawTarget.startsWith('mailto:') ||
        rawTarget.startsWith('file://')
      ) {
        continue;
      }

      const [pathAndQuery, rawAnchor] = rawTarget.split('#');
      const targetPathOnly = pathAndQuery.split('?')[0];
      const anchor = rawAnchor?.trim().toLowerCase();

      const resolved = targetPathOnly ? resolve(baseDir, targetPathOnly) : resolve(mdFile);
      if (!existsSync(resolved)) {
        fail(`Broken markdown link in ${relMd}: "${rawTarget}" (resolved to ${relative(ROOT, resolved)}).`);
        continue;
      }

      if (anchor && statSync(resolved).isFile() && resolved.endsWith('.md')) {
        const anchors = getMarkdownAnchors(resolved, anchorCache);
        if (!anchors.has(anchor)) {
          fail(
            `Broken markdown anchor in ${relMd}: "${rawTarget}" (heading "#${anchor}" not found in ${relative(ROOT, resolved).replaceAll('\\', '/')}).`
          );
        }
      }
    }

    for (const match of withoutCodeBlocks.matchAll(codePathRegex)) {
      const refPath = match[1];
      if (refPath.includes('<') || refPath.includes('*') || refPath.includes('..') || refPath.includes('{')) {
        continue;
      }
      // Skip example/placeholder paths, optional on-demand generated/project files, and starter example pages in derived projects
      if (
        refPath.includes('my-feature') ||
        refPath.includes('my-app') ||
        refPath.includes('example') ||
        refPath.includes('<name>') ||
        refPath === 'src/app/styles/_theme-colors.scss' ||
        refPath === 'scripts/material-icons.extra.json' ||
        (isDerivedProject && relMd.startsWith('docs/starter/') && refPath.startsWith('src/app/pages/'))
      ) {
        continue;
      }
      const resolved = join(ROOT, refPath);
      if (!existsSync(resolved)) {
        fail(`Stale file path reference in ${relMd}: \`${refPath}\` does not exist on disk.`);
      }
    }
  }
}

// ============================================================================
// Suite 5: package.json Scripts & Localization Routes Sync
// ============================================================================
function verifyScriptsAndRoutes() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const scripts = new Set(Object.keys(pkg.scripts ?? {}));

  // Verify environment.base.ts appVersion stays in sync with package.json version
  const envBasePath = join(ROOT, 'src', 'environments', 'environment.base.ts');
  if (existsSync(envBasePath)) {
    const envBaseText = readFileSync(envBasePath, 'utf8');
    const appVersionMatch = /appVersion:\s*'([^']+)'/.exec(envBaseText);
    if (!appVersionMatch) {
      fail('src/environments/environment.base.ts is missing an appVersion property.');
    } else if (appVersionMatch[1] !== pkg.version) {
      fail(
        `Version mismatch: src/environments/environment.base.ts has appVersion "${appVersionMatch[1]}" but package.json has version "${pkg.version}".`
      );
    }

    const releaseDateMatch = /releaseDate:\s*'([^']+)'/.exec(envBaseText);
    if (!releaseDateMatch) {
      fail('src/environments/environment.base.ts is missing a releaseDate property.');
    } else if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(releaseDateMatch[1])) {
      fail(
        `Invalid releaseDate format in src/environments/environment.base.ts: "${releaseDateMatch[1]}" (expected UTC ISO-8601, e.g. "2026-12-20T09:00:00Z").`
      );
    }
  }

  const skillFiles = listSubdirs(join(ROOT, '.agents', 'skills'))
    .map((dir) => join(ROOT, '.agents', 'skills', dir, 'SKILL.md'))
    .filter((f) => existsSync(f));
  const githubMdFiles = existsSync(join(ROOT, '.github'))
    ? readdirSync(join(ROOT, '.github'))
        .filter((name) => name.endsWith('.md'))
        .map((name) => join(ROOT, '.github', name))
    : [];
  const mdFiles = [
    ...walkFiles(DOCS_DIR, '.md'),
    join(ROOT, 'README.md'),
    join(ROOT, 'AGENTS.md'),
    ...githubMdFiles,
    ...skillFiles
  ].filter((f) => existsSync(f));
  const npmRunRegex = /npm run ([a-zA-Z0-9:_-]+)/g;

  for (const mdFile of mdFiles) {
    const content = readFileSync(mdFile, 'utf8');
    const relMd = relative(ROOT, mdFile).replaceAll('\\', '/');
    for (const match of content.matchAll(npmRunRegex)) {
      const scriptName = match[1];
      if (!scripts.has(scriptName)) {
        fail(`Documented script "npm run ${scriptName}" in ${relMd} does not exist in package.json.`);
      }
    }
  }

  // Verify non-default languages in app-core.config.ts exist in app.routes.ts and server route files
  const appCoreConfigText = readFileSync(join(ROOT, 'src', 'app', 'config', 'app-core.config.ts'), 'utf8');
  const appRoutesText = readFileSync(join(ROOT, 'src', 'app', 'app.routes.ts'), 'utf8');
  const serverRouteFiles = [
    'src/app/app.routes.server.ts',
    'src/app/app.routes.server.ssr.ts',
    'src/app/app.routes.server.static.ts'
  ].filter((relPath) => existsSync(join(ROOT, relPath)));

  const defaultLangMatch = /defaultLanguage:\s*'([^']+)'/.exec(appCoreConfigText);
  const defaultLang = defaultLangMatch?.[1];
  const langCodes = [...appCoreConfigText.matchAll(/code:\s*'([^']+)'/g)].map((m) => m[1]);

  for (const code of langCodes) {
    if (code === defaultLang) {
      continue;
    }
    if (!appRoutesText.includes(`path: '${code}'`)) {
      fail(`Supported language '${code}' in app-core.config.ts is missing a prefixed route in src/app/app.routes.ts.`);
    }
    for (const relRouteFile of serverRouteFiles) {
      const routeText = readFileSync(join(ROOT, relRouteFile), 'utf8');
      if (!routeText.includes(`path: '${code}'`)) {
        fail(`Supported language '${code}' in app-core.config.ts is missing a server route entry in ${relRouteFile}.`);
      }
    }
  }
}

// ============================================================================
// Suite 6: White-Label Architecture Layer Boundary Enforcement
// ============================================================================
function verifyArchitectureBoundaries() {
  const isDerivedProject = existsSync(join(ROOT, LOCK_FILE_NAME));
  const sharedBoundaryDirs =
    isDerivedProject && existsSync(join(ROOT, CONFIG_FILE_NAME))
      ? loadSyncConfig(ROOT)
          .include.filter((p) => p.startsWith('src/app/shared/'))
          .map((p) => join(ROOT, p))
          .filter((p) => existsSync(p) && statSync(p).isDirectory())
      : [join(ROOT, 'src', 'app', 'shared')];

  const layers = [
    { dir: join(ROOT, 'src', 'app', 'core'), forbidden: ['@config/', '@layouts/', '@shared/', '/pages/'] },
    ...sharedBoundaryDirs.map((dir) => ({ dir, forbidden: ['@config/', '@layouts/', '/pages/'] })),
    { dir: join(ROOT, 'src', 'app', 'layouts', 'starter-layout'), forbidden: ['@config/', '/pages/'] }
  ];

  for (const layer of layers) {
    const files = walkFiles(layer.dir, '.ts').filter((f) => !f.endsWith('.spec.ts'));
    for (const file of files) {
      const { imports } = analyzeTsFile(file);
      const relFile = relative(ROOT, file).replaceAll('\\', '/');
      for (const imp of imports) {
        for (const bad of layer.forbidden) {
          if (imp.includes(bad)) {
            fail(`Architecture boundary violation in ${relFile}: forbidden import "${imp}" (matches "${bad}").`);
          }
        }
      }
    }
  }
}

// ============================================================================
// Suite 7: Self-Hosted Material Symbols Icon Font Sync
// ============================================================================
function verifyMaterialIconsSync() {
  if (!existsSync(FONT_OUTPUT_PATH)) {
    fail(
      `Missing self-hosted icon font at ${relative(ROOT, FONT_OUTPUT_PATH).replaceAll('\\', '/')}. Run "npm run sync:icons-font".`
    );
    return;
  }

  if (!existsSync(MANIFEST_PATH)) {
    fail(
      `Missing icon font manifest at ${relative(ROOT, MANIFEST_PATH).replaceAll('\\', '/')}. Run "npm run sync:icons-font".`
    );
    return;
  }

  let manifestIcons;
  try {
    const parsed = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
    if (!Array.isArray(parsed?.icons)) {
      throw new Error('Missing "icons" array');
    }
    manifestIcons = new Set(parsed.icons);
  } catch (error) {
    fail(
      `Invalid icon font manifest (${relative(ROOT, MANIFEST_PATH).replaceAll('\\', '/')}): ${error instanceof Error ? error.message : String(error)}. Run "npm run sync:icons-font".`
    );
    return;
  }

  const usedIcons = [
    ...new Set([...scanUsedMaterialIcons(SRC_APP_DIR), ...readExtraIconNames(EXTRA_ICONS_CONFIG_PATH)])
  ];
  const missingIcons = usedIcons.filter((name) => !manifestIcons.has(name));

  if (missingIcons.length > 0) {
    fail(
      `Material Symbols icon(s) used in src/app/ are missing from the self-hosted font: ${missingIcons.join(', ')}. Run "npm run sync:icons-font" to update the font.`
    );
  }
}

// ============================================================================
// Suite 8: Starter & Project Docs Structure (Master Layouts, ADRs, Team Context)
// ============================================================================
function verifyMasterLayoutsAndTeamKnowledgeBase() {
  const srcLayoutsDir = join(ROOT, 'src', 'app', 'layouts');
  const docsLayoutsDir = join(STARTER_DOCS_DIR, 'layouts');
  const docsLayoutsIndexPath = join(docsLayoutsDir, 'README.md');

  const isDerivedProject = existsSync(join(ROOT, LOCK_FILE_NAME));

  if (!existsSync(docsLayoutsIndexPath)) {
    fail('Missing required starter layouts index: docs/starter/layouts/README.md');
  } else if (existsSync(srcLayoutsDir) && !isDerivedProject) {
    const layoutsIndex = readFileSync(docsLayoutsIndexPath, 'utf8');
    const codeLayouts = listSubdirs(srcLayoutsDir).filter((name) => name !== 'starter-layout');

    for (const layoutName of codeLayouts) {
      const layoutDocPath = join(docsLayoutsDir, layoutName, 'README.md');
      if (!existsSync(layoutDocPath)) {
        fail(
          `Missing starter layout spec docs/starter/layouts/${layoutName}/README.md for src/app/layouts/${layoutName}/.`
        );
      }
      if (!layoutsIndex.includes(`./${layoutName}/README.md`)) {
        fail(
          `Starter layout spec docs/starter/layouts/${layoutName}/README.md is not linked in docs/starter/layouts/README.md.`
        );
      }
    }
  }

  const decisionsDir = join(PROJECT_DOCS_DIR, 'decisions');
  const decisionsIndexPath = join(decisionsDir, 'README.md');

  if (!existsSync(decisionsIndexPath)) {
    fail('Missing required ADR index: docs/project/decisions/README.md');
  }

  if (existsSync(decisionsDir) && existsSync(decisionsIndexPath)) {
    const indexContent = readFileSync(decisionsIndexPath, 'utf8');
    const adrFiles = readdirSync(decisionsDir)
      .filter((name) => /^ADR-\d{4}-.+\.md$/.test(name))
      .sort();

    for (const adrFile of adrFiles) {
      if (!indexContent.includes(`./${adrFile}`)) {
        fail(`ADR file docs/project/decisions/${adrFile} is not linked in docs/project/decisions/README.md.`);
      }
    }
  }

  const teamContextDir = join(PROJECT_DOCS_DIR, 'team-context');
  const handoffsDir = join(PROJECT_DOCS_DIR, 'handoffs');
  const handoffsIndexPath = join(handoffsDir, 'README.md');
  const requiredDocsFiles = [
    join(DOCS_DIR, 'README.md'),
    join(PROJECT_DOCS_DIR, 'README.md'),
    join(PROJECT_DOCS_DIR, 'prd.md'),
    join(teamContextDir, 'README.md'),
    join(teamContextDir, 'status.md'),
    join(teamContextDir, 'roadmap.md'),
    handoffsIndexPath,
    join(STARTER_DOCS_DIR, 'README.md'),
    join(STARTER_DOCS_DIR, 'AGENTS.starter.md'),
    join(STARTER_DOCS_DIR, 'starter-catalog.md'),
    join(STARTER_DOCS_DIR, 'components', 'README.md'),
    join(STARTER_DOCS_DIR, 'specs', 'README.md'),
    join(STARTER_DOCS_DIR, 'guides', 'README.md'),
    join(STARTER_DOCS_DIR, 'guides', 'starter-reuse-guide.md'),
    join(STARTER_DOCS_DIR, 'guides', 'team-workflow-guide.md'),
    join(STARTER_DOCS_DIR, 'guides', 'release-guide.md'),
    join(STARTER_DOCS_DIR, 'guides', 'environment-variables-guide.md'),
    join(STARTER_DOCS_DIR, 'guides', 'search-indexing-guide.md'),
    join(STARTER_DOCS_DIR, 'guides', 'site-url-guide.md'),
    join(STARTER_DOCS_DIR, 'templates', 'README.md'),
    join(STARTER_DOCS_DIR, 'templates', 'prd-template.md'),
    join(STARTER_DOCS_DIR, 'templates', 'adr-template.md'),
    join(STARTER_DOCS_DIR, 'templates', 'handoff-template.md'),
    join(ROOT, '.agents', 'skills', 'team-workflow', 'SKILL.md'),
    join(ROOT, CONFIG_FILE_NAME)
  ];

  for (const required of requiredDocsFiles) {
    if (!existsSync(required)) {
      fail(`Missing required documentation/workflow file: ${relative(ROOT, required).replaceAll('\\', '/')}`);
    }
  }

  if (existsSync(handoffsDir) && existsSync(handoffsIndexPath)) {
    const handoffsIndex = readFileSync(handoffsIndexPath, 'utf8');
    const handoffFiles = readdirSync(handoffsDir)
      .filter((name) => name.endsWith('.md') && name !== 'README.md')
      .sort();

    for (const handoffFile of handoffFiles) {
      if (!handoffsIndex.includes(`./${handoffFile}`)) {
        fail(`Session handoff docs/project/handoffs/${handoffFile} is not linked in docs/project/handoffs/README.md.`);
      }
    }
  }

  // Verify docs/README.md links to both SSOT indexes and docs/project/README.md lists all docs/project/ entries
  const rootDocsIndexPath = join(DOCS_DIR, 'README.md');
  const projectDocsIndexPath = join(PROJECT_DOCS_DIR, 'README.md');
  if (existsSync(rootDocsIndexPath)) {
    const rootDocsIndex = readFileSync(rootDocsIndexPath, 'utf8');
    if (!rootDocsIndex.includes('./project/README.md')) {
      fail('docs/README.md must link to ./project/README.md.');
    }
    if (!rootDocsIndex.includes('./starter/README.md')) {
      fail('docs/README.md must link to ./starter/README.md.');
    }
  }

  if (existsSync(projectDocsIndexPath) && existsSync(PROJECT_DOCS_DIR)) {
    const projectDocsIndex = readFileSync(projectDocsIndexPath, 'utf8');
    const managedSubdirs = new Set(['decisions', 'handoffs', 'team-context']);

    for (const entry of readdirSync(PROJECT_DOCS_DIR).sort()) {
      if (entry === 'README.md') {
        continue;
      }
      const fullPath = join(PROJECT_DOCS_DIR, entry);
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        if (!projectDocsIndex.includes(`./${entry}/`)) {
          fail(`Project docs folder docs/project/${entry}/ is not linked in docs/project/README.md.`);
        }

        if (!managedSubdirs.has(entry)) {
          const subdirFiles = readdirSync(fullPath)
            .filter((name) => name.endsWith('.md') && name !== 'README.md')
            .sort();
          const subdirIndexPath = join(fullPath, 'README.md');
          const subdirIndex = existsSync(subdirIndexPath) ? readFileSync(subdirIndexPath, 'utf8') : '';

          for (const subFile of subdirFiles) {
            const linkedInProject =
              projectDocsIndex.includes(`./${entry}/${subFile}`) || subdirIndex.includes(`./${subFile}`);
            if (!linkedInProject) {
              fail(
                `Project doc docs/project/${entry}/${subFile} is not linked in docs/project/README.md${existsSync(subdirIndexPath) ? ` or docs/project/${entry}/README.md` : ''}.`
              );
            }
          }
        }
      } else if (entry.endsWith('.md')) {
        if (!projectDocsIndex.includes(`./${entry}`)) {
          fail(`Project doc docs/project/${entry} is not linked in docs/project/README.md.`);
        }
      }
    }
  }

  // Verify documented starter components under docs/starter/components/ stay in sync with src/app/shared/components/
  const docsComponentsDir = join(STARTER_DOCS_DIR, 'components');
  const docsComponentsIndexPath = join(docsComponentsDir, 'README.md');
  if (existsSync(docsComponentsDir) && existsSync(docsComponentsIndexPath)) {
    const componentsIndex = readFileSync(docsComponentsIndexPath, 'utf8');
    const documentedComponents = listSubdirs(docsComponentsDir);

    // In the upstream starter repo, verify every starter component folder is documented in docs/starter/components/README.md
    if (!isDerivedProject && existsSync(SRC_SHARED_COMPONENTS_DIR)) {
      for (const componentName of listSubdirs(SRC_SHARED_COMPONENTS_DIR)) {
        const codeDir = join(SRC_SHARED_COMPONENTS_DIR, componentName);
        if (!componentsIndex.includes(`${componentName}/`)) {
          fail(
            `Starter component src/app/shared/components/${componentName}/ is not indexed in docs/starter/components/README.md.`
          );
        }
        const implFiles = walkFiles(codeDir, '.ts').filter((f) => !f.endsWith('.spec.ts'));
        for (const implFile of implFiles) {
          const { exportsList, publicMembers } = analyzeTsFile(implFile);
          const relImpl = relative(ROOT, implFile).replaceAll('\\', '/');
          for (const symbol of exportsList) {
            if (!componentsIndex.includes(symbol)) {
              fail(`Missing exported symbol "${symbol}" from ${relImpl} in docs/starter/components/README.md.`);
            }
          }
          if (!documentedComponents.includes(componentName)) {
            for (const member of publicMembers) {
              if (!componentsIndex.includes(member)) {
                fail(`Missing public member "${member}" from ${relImpl} in docs/starter/components/README.md.`);
              }
            }
          }
        }
      }
    }

    for (const componentName of documentedComponents) {
      const codeDir = join(SRC_SHARED_COMPONENTS_DIR, componentName);
      const docDir = join(docsComponentsDir, componentName);

      if (!existsSync(codeDir)) {
        fail(
          `Orphaned component doc folder docs/starter/components/${componentName}/ has no matching src/app/shared/components/${componentName}/ folder.`
        );
        continue;
      }

      if (!componentsIndex.includes(`./${componentName}/README.md`)) {
        fail(`docs/starter/components/README.md does not link to ./${componentName}/README.md.`);
      }

      const readmePath = join(docDir, 'README.md');
      const testSpecPath = join(docDir, 'test-spec.md');
      const aiPromptPath = join(docDir, 'ai-prompt.md');

      for (const requiredDoc of [readmePath, testSpecPath, aiPromptPath]) {
        if (!existsSync(requiredDoc)) {
          fail(`Missing required component doc file: ${relative(ROOT, requiredDoc).replaceAll('\\', '/')}`);
        }
      }

      if (!existsSync(readmePath) || !existsSync(aiPromptPath)) {
        continue;
      }

      const readme = readFileSync(readmePath, 'utf8');
      const aiPrompt = readFileSync(aiPromptPath, 'utf8');
      const implFiles = walkFiles(codeDir, '.ts').filter((f) => !f.endsWith('.spec.ts'));

      for (const implFile of implFiles) {
        const { exportsList, publicMembers, injectedTokens } = analyzeTsFile(implFile);
        const relImpl = relative(ROOT, implFile).replaceAll('\\', '/');

        for (const symbol of [...exportsList, ...publicMembers, ...injectedTokens]) {
          if (!readme.includes(symbol)) {
            fail(
              `Missing symbol/member "${symbol}" from ${relImpl} in docs/starter/components/${componentName}/README.md.`
            );
          }
          if (!aiPrompt.includes(symbol)) {
            fail(
              `Missing symbol/member "${symbol}" from ${relImpl} in docs/starter/components/${componentName}/ai-prompt.md.`
            );
          }
        }
      }
    }
  }

  // Verify Section 2 Core Services API identifiers in docs/starter/starter-catalog.md match AST exports/members
  const starterCatalogPath = join(STARTER_DOCS_DIR, 'starter-catalog.md');
  if (existsSync(starterCatalogPath)) {
    const catalogText = readFileSync(starterCatalogPath, 'utf8');
    const sec2Match = /## 2\. Core Services[\s\S]*?(?=\n---|\n## 3\.)/.exec(catalogText);
    if (sec2Match) {
      for (const line of sec2Match[0].split(/\r?\n/)) {
        const cols = line.split(/(?<!\\)\|/);
        if (cols.length < 4) {
          continue;
        }
        const pathMatch = /`([a-z0-9-]+)\/[^`]+`/.exec(cols[2]);
        if (!pathMatch) {
          continue;
        }
        const serviceDirName = pathMatch[1];
        const apiCol = cols[3];
        const serviceCodeDir = join(SRC_SERVICES_DIR, serviceDirName);
        if (!existsSync(serviceCodeDir)) {
          fail(`docs/starter/starter-catalog.md references unknown core service folder "${serviceDirName}".`);
          continue;
        }
        /** @type {Set<string>} */
        const knownIdentifiers = new Set();
        for (const tsFile of walkFiles(serviceCodeDir, '.ts').filter((f) => !f.endsWith('.spec.ts'))) {
          const { exportsList, publicMembers } = analyzeTsFile(tsFile);
          for (const id of [...exportsList, ...publicMembers]) {
            knownIdentifiers.add(id);
          }
        }
        const apiListPart = apiCol.replace(/\s+\([^)]*(?:\([^)]*\)[^)]*)*\)\s*$/, '');
        for (const tokenMatch of apiListPart.matchAll(/`([A-Za-z_][A-Za-z0-9_]*)(?:\([^)]*\))?`/g)) {
          const ident = tokenMatch[1];
          if (!knownIdentifiers.has(ident)) {
            fail(
              `docs/starter/starter-catalog.md lists unknown API "${ident}" for core service "${serviceDirName}" (not found in src/app/core/services/${serviceDirName}/).`
            );
          }
        }
      }
    }
  }

  // Verify docs/starter/README.md and starter section indexes list all their entries (SSOT)
  const starterDocsIndexPath = join(STARTER_DOCS_DIR, 'README.md');
  if (existsSync(starterDocsIndexPath) && existsSync(STARTER_DOCS_DIR)) {
    const starterDocsIndex = readFileSync(starterDocsIndexPath, 'utf8');
    for (const entry of readdirSync(STARTER_DOCS_DIR).sort()) {
      if (entry === 'README.md') {
        continue;
      }
      const fullPath = join(STARTER_DOCS_DIR, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        if (!starterDocsIndex.includes(`./${entry}/`)) {
          fail(`Starter docs folder docs/starter/${entry}/ is not linked in docs/starter/README.md.`);
        }
      } else if (entry.endsWith('.md')) {
        if (!starterDocsIndex.includes(`./${entry}`)) {
          fail(`Starter doc docs/starter/${entry} is not linked in docs/starter/README.md.`);
        }
      }
    }
  }

  for (const section of ['specs', 'guides', 'templates']) {
    const sectionDir = join(STARTER_DOCS_DIR, section);
    const sectionIndexPath = join(sectionDir, 'README.md');
    if (existsSync(sectionDir) && existsSync(sectionIndexPath)) {
      const sectionIndex = readFileSync(sectionIndexPath, 'utf8');
      const sectionFiles = readdirSync(sectionDir)
        .filter((name) => name.endsWith('.md') && name !== 'README.md')
        .sort();
      for (const file of sectionFiles) {
        if (!sectionIndex.includes(`./${file}`)) {
          fail(`Starter doc docs/starter/${section}/${file} is not linked in docs/starter/${section}/README.md.`);
        }
      }
    }
  }
}

// ============================================================================
// Suite 9: Starter Sync Config Integrity & Derived-Project Drift Guard
// ============================================================================
function verifyStarterSyncConfigAndDrift() {
  if (!existsSync(join(ROOT, CONFIG_FILE_NAME))) {
    return;
  }

  try {
    const config = loadSyncConfig(ROOT);
    const includeSet = new Set(config.include);
    for (const includePath of config.include) {
      if (!existsSync(join(ROOT, includePath))) {
        fail(`${CONFIG_FILE_NAME} lists "${includePath}" in "include", but that path does not exist on disk.`);
      }
    }

    const drift = checkStarterDrift(ROOT);
    if (!drift.hasLock) {
      // In the upstream starter repo, verify hybridReview paths exist and all starter scripts/server/shared-components are registered in include
      for (const hybridPath of config.hybridReview) {
        if (!existsSync(join(ROOT, hybridPath))) {
          fail(`${CONFIG_FILE_NAME} lists "${hybridPath}" in "hybridReview", but that path does not exist on disk.`);
        }
      }
      const scriptsDir = join(ROOT, 'scripts');
      if (existsSync(scriptsDir)) {
        for (const entry of readdirSync(scriptsDir).sort()) {
          if (entry.endsWith('.mjs') && !includeSet.has(`scripts/${entry}`)) {
            fail(`Upstream starter script "scripts/${entry}" is missing from ${CONFIG_FILE_NAME} "include".`);
          }
        }
      }
      const serverDir = join(ROOT, 'src', 'server');
      if (existsSync(serverDir)) {
        for (const entry of readdirSync(serverDir).sort()) {
          if (entry.endsWith('.ts') && !includeSet.has(`src/server/${entry}`)) {
            fail(`Upstream starter server file "src/server/${entry}" is missing from ${CONFIG_FILE_NAME} "include".`);
          }
        }
      }
      const serverMiddlewareDir = join(ROOT, 'src', 'server', 'middleware');
      if (existsSync(serverMiddlewareDir)) {
        for (const entry of readdirSync(serverMiddlewareDir).sort()) {
          if (entry.endsWith('.ts') && !includeSet.has(`src/server/middleware/${entry}`)) {
            fail(
              `Upstream starter middleware "src/server/middleware/${entry}" is missing from ${CONFIG_FILE_NAME} "include".`
            );
          }
        }
      }
      if (existsSync(SRC_SHARED_COMPONENTS_DIR)) {
        for (const compDir of listSubdirs(SRC_SHARED_COMPONENTS_DIR)) {
          if (!includeSet.has(`src/app/shared/components/${compDir}`)) {
            fail(
              `Upstream starter component "src/app/shared/components/${compDir}" is missing from ${CONFIG_FILE_NAME} "include".`
            );
          }
        }
      }
    }
    if (drift.hasLock && !drift.inSync) {
      for (const f of drift.modified) {
        fail(
          `Starter-owned file "${f}" was modified locally. Fix upstream in angular-starter and run "npm run sync:starter".`
        );
      }
      for (const f of drift.deleted) {
        fail(
          `Starter-owned file "${f}" was deleted locally. Run "npm run sync:starter" or add to "exclude" in ${CONFIG_FILE_NAME}.`
        );
      }
      for (const f of drift.added) {
        fail(
          `Unexpected local file "${f}" inside a starter-owned directory. Move it to project-owned paths or add to "exclude" in ${CONFIG_FILE_NAME}.`
        );
      }
    }
    const workarounds = checkDerivedProjectWorkarounds(ROOT);
    for (const issue of workarounds.issues) {
      fail(issue);
    }
  } catch (error) {
    fail(`Starter sync verification failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Execute all verification suites
const queryParamConsts = verifyCoreServices();
verifyIndexHtmlContract(queryParamConsts);
verifyMarkdownLinksAndPaths();
verifyScriptsAndRoutes();
verifyArchitectureBoundaries();
verifyMaterialIconsSync();
verifyMasterLayoutsAndTeamKnowledgeBase();
verifyStarterSyncConfigAndDrift();

if (errors.length > 0) {
  process.stderr.write(`\n[verify:docs-sync] Found ${String(errors.length)} doc-code drift issue(s):\n\n`);
  for (const err of errors) {
    process.stderr.write(`  - ${err}\n`);
  }
  process.stderr.write('\n');
  process.exit(1);
}

process.stdout.write(
  '[verify:docs-sync] All docs, service contracts, links, scripts, and layer boundaries are in sync.\n'
);
