import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ICONS_FONT_PATTERN = /^material-symbols-outlined-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_VARIABLE_FONT_PATTERN = /^inter-latin-wght-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_FONT_PATTERN = /^inter-latin-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_HEADING_FONT_PATTERN = /^inter-latin-600-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_VARIABLE_FONT_PATTERN = /^noto-sans-myanmar-myanmar-wght-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_FONT_PATTERN = /^noto-sans-myanmar-myanmar-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_HEADING_FONT_PATTERN = /^noto-sans-myanmar-myanmar-600-normal-[0-9A-Za-z_-]{8}\.woff2$/;

const MAIN_BUNDLE_PATTERN = /^main-[0-9A-Za-z_-]{8}\.js$/;
const JS_CHUNK_PATTERN = /^chunk-[0-9A-Za-z_-]{8}\.js$/;
const MY_TRANSLATIONS_IMPORT_PATTERN = /["']\.\/(chunk-[0-9A-Za-z_-]{8}\.js)["']\)\.then\([^)]*MY_TRANSLATIONS\b/;
const MY_TRANSLATIONS_EXPORT_PATTERN = /\bMY_TRANSLATIONS\b/;

const FONT_PRELOAD_TAG_REGEX = /\r?\n?[ \t]*<link\b(?=[^>]*\brel=["']preload["'])(?=[^>]*\bas=["']font["'])[^>]*>/gi;

const SEO_HEAD_TAG_REGEX =
  /(?:<meta\b[^>]*\b(?:name=["'](?:description|robots|twitter:[^"']+)["']|property=["'](?:og:[^"']+|article:[^"']+)["'])[^>]*>|<link\b[^>]*\brel=["'](?:canonical|alternate|prev|next)["'][^>]*>|<script\b[^>]*\bid=["']app-seo-json-ld["'][^>]*>[\s\S]*?<\/script>)/gi;

export interface BuiltCriticalFonts {
  readonly icons: string | null;
  readonly latin: string | null;
  readonly latinHeading?: string | null;
  readonly myanmar: string | null;
  readonly myanmarHeading?: string | null;
}

export interface BuiltLocaleChunks {
  readonly myanmarI18n: string | null;
}

export interface TopToolbarLogoPreload {
  readonly href: string;
  readonly type?: string;
  readonly media?: string;
}

export interface OptimizeHtmlHeadOptions {
  readonly fonts: BuiltCriticalFonts;
  /** Optional locale-specific lazy JS chunks to emit as `<link rel="modulepreload">`. */
  readonly localeChunks?: BuiltLocaleChunks;
  /** Override Myanmar locale detection; when omitted, detected from `<html lang="my...">`. */
  readonly isMyanmar?: boolean;
}

/**
 * Discovers built hashed critical WOFF2 font paths under `browserDistDir` so SSR HTML
 * responses can inject locale-aware early `<link rel="preload">` hints.
 * Automatically prefers variable WOFF2 fonts (`*-wght-normal-*`) when present, otherwise
 * pairs body (`400`) and heading/LCP (`600`) weights.
 */
export function discoverBuiltCriticalFonts(browserDistDir: string): BuiltCriticalFonts {
  const found: {
    icons: string | null;
    latinVariable: string | null;
    latin400: string | null;
    latin600: string | null;
    myanmarVariable: string | null;
    myanmar400: string | null;
    myanmar600: string | null;
  } = {
    icons: null,
    latinVariable: null,
    latin400: null,
    latin600: null,
    myanmarVariable: null,
    myanmar400: null,
    myanmar600: null
  };

  if (!existsSync(browserDistDir)) {
    return { icons: null, latin: null, latinHeading: null, myanmar: null, myanmarHeading: null };
  }

  const walk = (currentDir: string): void => {
    for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const href = `/${relative(browserDistDir, fullPath).replaceAll('\\', '/')}`;
        if (!found.icons && ICONS_FONT_PATTERN.test(entry.name)) {
          found.icons = href;
        } else if (!found.latinVariable && LATIN_VARIABLE_FONT_PATTERN.test(entry.name)) {
          found.latinVariable = href;
        } else if (!found.latin400 && LATIN_FONT_PATTERN.test(entry.name)) {
          found.latin400 = href;
        } else if (!found.latin600 && LATIN_HEADING_FONT_PATTERN.test(entry.name)) {
          found.latin600 = href;
        } else if (!found.myanmarVariable && MYANMAR_VARIABLE_FONT_PATTERN.test(entry.name)) {
          found.myanmarVariable = href;
        } else if (!found.myanmar400 && MYANMAR_FONT_PATTERN.test(entry.name)) {
          found.myanmar400 = href;
        } else if (!found.myanmar600 && MYANMAR_HEADING_FONT_PATTERN.test(entry.name)) {
          found.myanmar600 = href;
        }
      }
    }
  };

  walk(browserDistDir);

  return {
    icons: found.icons,
    latin: found.latinVariable ?? found.latin400,
    latinHeading: found.latinVariable ? null : found.latin600,
    myanmar: found.myanmarVariable ?? found.myanmar400,
    myanmarHeading: found.myanmarVariable ? null : found.myanmar600
  };
}

/**
 * Discovers built lazy non-default locale i18n chunk paths (e.g. `MY_TRANSLATIONS`) under
 * `browserDistDir` so Myanmar HTML responses can emit an early `<link rel="modulepreload">`
 * and eliminate the post-`main.js` hydration waterfall.
 */
export function discoverBuiltLocaleChunks(browserDistDir: string): BuiltLocaleChunks {
  if (!existsSync(browserDistDir)) {
    return { myanmarI18n: null };
  }

  const rootEntries = readdirSync(browserDistDir, { withFileTypes: true }).filter((e) => e.isFile());

  for (const entry of rootEntries) {
    if (!MAIN_BUNDLE_PATTERN.test(entry.name)) {
      continue;
    }
    const source = readFileSync(join(browserDistDir, entry.name), 'utf8');
    const match = MY_TRANSLATIONS_IMPORT_PATTERN.exec(source);
    if (match?.[1] && existsSync(join(browserDistDir, match[1]))) {
      return { myanmarI18n: `/${match[1]}` };
    }
  }

  for (const entry of rootEntries) {
    if (!JS_CHUNK_PATTERN.test(entry.name)) {
      continue;
    }
    const source = readFileSync(join(browserDistDir, entry.name), 'utf8');
    if (MY_TRANSLATIONS_EXPORT_PATTERN.test(source)) {
      return { myanmarI18n: `/${entry.name}` };
    }
  }

  return { myanmarI18n: null };
}

function readHtmlAttr(tag: string, attrName: string): string | null {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = regex.exec(tag);
  return match ? (match.at(1) ?? match.at(2) ?? '').trim() : null;
}

function isSafePreloadHref(href: string | null): href is string {
  if (!href) {
    return false;
  }
  const trimmed = href.trim();
  if (!trimmed || /[\s"'<>]/.test(trimmed)) {
    return false;
  }
  return (trimmed.startsWith('/') && !trimmed.startsWith('//')) || /^https?:\/\//i.test(trimmed);
}

function inferImageMimeType(href: string): string | undefined {
  const cleanPath = href.split(/[?#]/, 1)[0]?.toLowerCase() ?? '';
  if (cleanPath.endsWith('.svg')) {
    return 'image/svg+xml';
  }
  if (cleanPath.endsWith('.webp')) {
    return 'image/webp';
  }
  if (cleanPath.endsWith('.avif')) {
    return 'image/avif';
  }
  if (cleanPath.endsWith('.png')) {
    return 'image/png';
  }
  if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  return undefined;
}

function invertMediaQuery(media: string): string {
  const trimmed = media.trim();
  if (/^not\s+/i.test(trimmed)) {
    return trimmed.replace(/^not\s+/i, '').trim();
  }
  return `not all and ${trimmed}`;
}

/**
 * Extracts unique top-toolbar brand logo image preload candidates from rendered SSR/SSG HTML
 * (`<picture class="...brand-link__picture...">` or `<img class="...brand-link__logo...">`).
 * Preserves responsive `media` queries so mobile and desktop viewports only preload their active logo.
 */
export function extractTopToolbarLogoPreloads(html: string): TopToolbarLogoPreload[] {
  const headCloseIndex = html.search(/<\/head>/i);
  const bodyHtml = headCloseIndex === -1 ? html : html.slice(headCloseIndex);
  const results: TopToolbarLogoPreload[] = [];
  const seen = new Set<string>();

  const addCandidate = (href: string | null, type?: string | null, media?: string | null): void => {
    if (!isSafePreloadHref(href)) {
      return;
    }
    const normalizedMedia = media?.trim() || undefined;
    const key = `${href}|${normalizedMedia ?? ''}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    const resolvedType = type?.trim() || inferImageMimeType(href);
    results.push({
      href,
      ...(resolvedType ? { type: resolvedType } : {}),
      ...(normalizedMedia ? { media: normalizedMedia } : {})
    });
  };

  const pictureRegex =
    /<picture\b[^>]*\bclass=(?:"[^"]*\bbrand-link__picture\b[^"]*"|'[^']*\bbrand-link__picture\b[^']*')[^>]*>([\s\S]*?)<\/picture>/gi;
  let matchedPicture = false;
  let pictureMatch: RegExpExecArray | null;
  while ((pictureMatch = pictureRegex.exec(bodyHtml)) !== null) {
    matchedPicture = true;
    const innerHtml = pictureMatch.at(1) ?? '';
    const sourceMatch = /<source\b[^>]*>/i.exec(innerHtml);
    const imgMatch = /<img\b[^>]*>/i.exec(innerHtml);

    const sourceSrcset = sourceMatch ? readHtmlAttr(sourceMatch[0], 'srcset') : null;
    const sourceHref = sourceSrcset ? (sourceSrcset.split(',')[0]?.trim().split(/\s+/)[0] ?? null) : null;
    const sourceMedia = sourceMatch ? readHtmlAttr(sourceMatch[0], 'media') : null;
    const sourceType = sourceMatch ? readHtmlAttr(sourceMatch[0], 'type') : null;
    const imgHref = imgMatch ? readHtmlAttr(imgMatch[0], 'src') : null;

    if (sourceHref && sourceMedia) {
      addCandidate(sourceHref, sourceType, sourceMedia);
      if (imgHref && imgHref !== sourceHref) {
        addCandidate(imgHref, undefined, invertMediaQuery(sourceMedia));
      }
    } else if (imgHref) {
      addCandidate(imgHref);
    }
  }

  if (!matchedPicture) {
    const imgRegex = /<img\b[^>]*\bclass=(?:"[^"]*\bbrand-link__logo\b[^"]*"|'[^']*\bbrand-link__logo\b[^']*')[^>]*>/gi;
    let imgMatch: RegExpExecArray | null;
    while ((imgMatch = imgRegex.exec(bodyHtml)) !== null) {
      addCandidate(readHtmlAttr(imgMatch[0], 'src'));
    }
  }

  return results;
}

function hasImagePreload(headHtml: string, href: string): boolean {
  const linkRegex = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(headHtml)) !== null) {
    const tag = match[0];
    if (
      readHtmlAttr(tag, 'rel')?.toLowerCase() === 'preload' &&
      readHtmlAttr(tag, 'as')?.toLowerCase() === 'image' &&
      readHtmlAttr(tag, 'href') === href
    ) {
      return true;
    }
  }
  return false;
}

function hasModulePreload(headHtml: string, href: string): boolean {
  const bare = href.replace(/^\//, '');
  return (
    headHtml.includes(`rel="modulepreload" href="${href}"`) ||
    headHtml.includes(`rel="modulepreload" href="${bare}"`) ||
    headHtml.includes(`rel='modulepreload' href='${href}'`) ||
    headHtml.includes(`rel='modulepreload' href='${bare}'`)
  );
}

/**
 * Optimizes an HTML document's `<head>` by:
 * 1. Placing locale-aware critical font `<link rel="preload">` tags directly after `<meta name="viewport">`.
 * 2. Hoisting SEO meta/link/JSON-LD tags before Angular's inlined `<style>` / stylesheet tags so crawlers
 *    and social preview bots read metadata within the first few kilobytes.
 * 3. Preloading the active lazy non-default locale i18n chunk (`<link rel="modulepreload">`) on Myanmar routes.
 * 4. Leaving every executable inline `<script>` untouched so CSP nonces/hashes stay valid.
 */
export function optimizeHtmlHead(html: string, options: OptimizeHtmlHeadOptions): string {
  const headOpenMatch = /<head\b[^>]*>/i.exec(html);
  const headCloseIndex = html.search(/<\/head>/i);
  if (!headOpenMatch || headCloseIndex === -1) {
    return html;
  }

  const headStart = headOpenMatch.index + headOpenMatch[0].length;
  const originalHead = html.slice(headStart, headCloseIndex);
  const isMyanmarDoc = options.isMyanmar ?? /<html\b[^>]*\blang=["']my\b/i.test(html.slice(0, headOpenMatch.index));

  let workingHead = originalHead.replace(FONT_PRELOAD_TAG_REGEX, '');

  const rawFontHrefs = isMyanmarDoc
    ? [options.fonts.icons, options.fonts.myanmar, options.fonts.myanmarHeading]
    : [options.fonts.icons, options.fonts.latin, options.fonts.latinHeading];
  const desiredFontHrefs = [
    ...new Set(rawFontHrefs.filter((href): href is string => typeof href === 'string' && href.length > 0))
  ];
  const fontPreloadMarkup = desiredFontHrefs
    .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`)
    .join('');

  const logoPreloadMarkup = extractTopToolbarLogoPreloads(html)
    .filter((item) => !hasImagePreload(workingHead, item.href))
    .map(
      (item) =>
        `<link rel="preload" href="${item.href}" as="image"${item.type ? ` type="${item.type}"` : ''}${item.media ? ` media="${item.media}"` : ''}>`
    )
    .join('');

  const preloadMarkup = `${fontPreloadMarkup}${logoPreloadMarkup}`;

  const seoTags: string[] = [];
  workingHead = workingHead.replace(SEO_HEAD_TAG_REGEX, (tag) => {
    seoTags.push(tag);
    return '';
  });

  if (preloadMarkup) {
    const viewportMatch = /<meta\b[^>]*\bname=["']viewport["'][^>]*>/i.exec(workingHead);
    if (viewportMatch) {
      const insertPos = viewportMatch.index + viewportMatch[0].length;
      workingHead = `${workingHead.slice(0, insertPos)}\n    ${preloadMarkup}${workingHead.slice(insertPos)}`;
    } else {
      workingHead = `${preloadMarkup}${workingHead}`;
    }
  }

  if (seoTags.length > 0) {
    const seoMarkup = seoTags.join('');
    const firstStyleMatch = /<link\b[^>]*\brel=["']stylesheet["'][^>]*>|<style\b[^>]*>/i.exec(workingHead);
    if (firstStyleMatch) {
      workingHead = `${workingHead.slice(0, firstStyleMatch.index)}${seoMarkup}${workingHead.slice(firstStyleMatch.index)}`;
    } else {
      workingHead = `${workingHead}${seoMarkup}`;
    }
  }

  const myanmarI18nHref = isMyanmarDoc ? options.localeChunks?.myanmarI18n : null;
  if (myanmarI18nHref && !hasModulePreload(workingHead, myanmarI18nHref)) {
    workingHead = `${workingHead}<link rel="modulepreload" href="${myanmarI18nHref}">`;
  }

  return `${html.slice(0, headStart)}${workingHead}${html.slice(headCloseIndex)}`;
}
