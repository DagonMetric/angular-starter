import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Starter-level default extra icon names (empty — `scanUsedMaterialIcons()` auto-detects
 * icons referenced in `src/app/`). Derived projects needing extra dynamic/CMS icons can
 * place `{ "icons": ["..."] }` in project-owned `scripts/material-icons.extra.json`
 * or pass `--extra icon_a,icon_b`.
 */
export const EXTRA_ICON_NAMES = [];

const __dirname = dirname(fileURLToPath(import.meta.url));
export const SRC_APP_DIR = resolve(__dirname, '../src/app');
export const FONT_OUTPUT_PATH = resolve(__dirname, '../src/app/styles/fonts/material-symbols-outlined.woff2');
export const MANIFEST_PATH = resolve(__dirname, './material-icons.manifest.json');
export const EXTRA_ICONS_CONFIG_PATH = resolve(__dirname, './material-icons.extra.json');

const ICON_NAME_REGEX = /^[a-z][a-z0-9_]*$/;
const CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function walkAppSourceFiles(dir) {
  if (!existsSync(dir)) {
    return [];
  }
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkAppSourceFiles(fullPath));
    } else if ((entry.name.endsWith('.html') || entry.name.endsWith('.ts')) && !entry.name.endsWith('.spec.ts')) {
      results.push(fullPath);
    }
  }
  return results;
}

function addValidIcon(set, candidate) {
  const trimmed = candidate.trim();
  if (ICON_NAME_REGEX.test(trimmed)) {
    set.add(trimmed);
  }
}

/**
 * Reads optional project-specific extra Material Symbols icon names from a JSON config file
 * (`{ "icons": ["..."] }` or `["..."]`) without modifying starter-owned `scripts/sync-material-icons.mjs`.
 */
export function readExtraIconNames(configPath = EXTRA_ICONS_CONFIG_PATH) {
  if (!existsSync(configPath)) {
    return [];
  }

  const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
  const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.icons) ? parsed.icons : [];
  const icons = new Set();
  for (const item of rawList) {
    if (typeof item === 'string') {
      addValidIcon(icons, item);
    }
  }
  return [...icons].sort();
}

function parseCliExtraIcons(argv) {
  const icons = new Set();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    let raw = '';
    if (arg === '--extra' && typeof argv[i + 1] === 'string') {
      raw = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--extra=')) {
      raw = arg.slice('--extra='.length);
    }
    if (raw) {
      for (const token of raw.split(',')) {
        addValidIcon(icons, token);
      }
    }
  }
  return [...icons].sort();
}

/**
 * Automatically scans `.html` and `.ts` files (excluding `*.spec.ts`) under `srcDir`
 * to collect Material Symbols ligature names used by `<mat-icon>`, `icon: '...'`
 * properties, and `*_ICONS` lookup maps.
 */
export function scanUsedMaterialIcons(srcDir = SRC_APP_DIR) {
  const icons = new Set();
  const files = walkAppSourceFiles(srcDir);

  const matIconBlockRegex = /<mat-icon\b[^>]*>([\s\S]*?)<\/mat-icon>/g;
  const fontIconAttrRegex = /\bfontIcon\s*=\s*["']([a-z][a-z0-9_]*)["']/g;
  const boundFontIconAttrRegex = /\[fontIcon\]\s*=\s*"([^"]+)"|\[fontIcon\]\s*=\s*'([^']+)'/g;
  const quotedStringRegex = /'([a-z][a-z0-9_]*)'|"([a-z][a-z0-9_]*)"/g;
  const iconPropRegex = /\bicon\s*:\s*['"]([a-z][a-z0-9_]*)['"]/g;
  const iconMapBlockRegex = /\b[A-Z0-9_]*ICONS\b[^=]*=\s*\{([\s\S]*?)\}/g;
  const objectStringValueRegex = /:\s*['"]([a-z][a-z0-9_]*)['"]/g;

  for (const file of files) {
    const content = readFileSync(file, 'utf8');

    // 1. <mat-icon>literal</mat-icon> and string literals inside <mat-icon>{{ ... }}</mat-icon>
    for (const match of content.matchAll(matIconBlockRegex)) {
      const inner = match[1].trim();
      if (!inner) {
        continue;
      }

      if (inner.includes('{{')) {
        for (const strMatch of inner.matchAll(quotedStringRegex)) {
          addValidIcon(icons, strMatch[1] ?? strMatch[2] ?? '');
        }
      } else {
        addValidIcon(icons, inner);
      }
    }

    // 1b. fontIcon="settings" and [fontIcon]="isDark() ? 'dark_mode' : 'light_mode'"
    for (const match of content.matchAll(fontIconAttrRegex)) {
      addValidIcon(icons, match[1]);
    }
    for (const match of content.matchAll(boundFontIconAttrRegex)) {
      const expr = match[1] ?? match[2] ?? '';
      for (const strMatch of expr.matchAll(quotedStringRegex)) {
        addValidIcon(icons, strMatch[1] ?? strMatch[2] ?? '');
      }
    }

    if (file.endsWith('.ts')) {
      // 2. Object properties such as `icon: 'home'`
      for (const match of content.matchAll(iconPropRegex)) {
        addValidIcon(icons, match[1]);
      }

      // 3. Constant maps such as `COLOR_MODE_ICONS` / `MODE_ICONS`
      for (const blockMatch of content.matchAll(iconMapBlockRegex)) {
        for (const valMatch of blockMatch[1].matchAll(objectStringValueRegex)) {
          addValidIcon(icons, valMatch[1]);
        }
      }
    }
  }

  return [...icons].sort();
}

async function syncMaterialIconsFont() {
  const detectedIcons = scanUsedMaterialIcons(SRC_APP_DIR);
  const configExtraIcons = readExtraIconNames(EXTRA_ICONS_CONFIG_PATH);
  const cliExtraIcons = parseCliExtraIcons(process.argv.slice(2));
  const extraIcons = [...new Set([...EXTRA_ICON_NAMES, ...configExtraIcons, ...cliExtraIcons])].sort();
  const allIcons = [...new Set([...detectedIcons, ...extraIcons])].sort();

  const cssUrl =
    'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0' +
    `&icon_names=${allIcons.join(',')}&display=block`;

  const cssResponse = await fetch(cssUrl, {
    headers: { 'User-Agent': CHROME_USER_AGENT }
  });
  if (!cssResponse.ok) {
    throw new Error(`Failed to fetch Google Fonts CSS (${cssResponse.status} ${cssResponse.statusText})`);
  }

  const cssText = await cssResponse.text();
  const match = cssText.match(/src:\s*url\(([^)]+)\)\s*format\('woff2'\)/);
  if (!match?.[1]) {
    throw new Error('Could not find woff2 URL in Google Fonts CSS response.');
  }

  const fontUrl = match[1].replace(/^['"]|['"]$/g, '');
  const fontResponse = await fetch(fontUrl, {
    headers: { 'User-Agent': CHROME_USER_AGENT }
  });
  if (!fontResponse.ok) {
    throw new Error(`Failed to download woff2 font (${fontResponse.status} ${fontResponse.statusText})`);
  }

  const fontBytes = new Uint8Array(await fontResponse.arrayBuffer());
  await mkdir(dirname(FONT_OUTPUT_PATH), { recursive: true });
  await writeFile(FONT_OUTPUT_PATH, fontBytes);
  await writeFile(MANIFEST_PATH, `${JSON.stringify({ icons: allIcons }, null, 2)}\n`, 'utf8');

  process.stdout.write(
    `[sync-material-icons] Auto-detected ${detectedIcons.length} icons + ${extraIcons.length} extra = ${allIcons.length} unique icons (${fontBytes.byteLength} bytes)\n`
  );
  process.stdout.write(`[sync-material-icons] Font: ${FONT_OUTPUT_PATH}\n`);
  process.stdout.write(`[sync-material-icons] Manifest: ${MANIFEST_PATH}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  syncMaterialIconsFont().catch((error) => {
    process.stderr.write(`[sync-material-icons] ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  });
}
