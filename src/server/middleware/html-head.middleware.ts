import { existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ICONS_FONT_PATTERN = /^material-symbols-outlined-[0-9A-Za-z_-]{8}\.woff2$/;
const LATIN_FONT_PATTERN = /^inter-latin-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;
const MYANMAR_FONT_PATTERN = /^noto-sans-myanmar-myanmar-400-normal-[0-9A-Za-z_-]{8}\.woff2$/;

const FONT_PRELOAD_TAG_REGEX = /\r?\n?[ \t]*<link\b(?=[^>]*\brel=["']preload["'])(?=[^>]*\bas=["']font["'])[^>]*>/gi;

const SEO_HEAD_TAG_REGEX =
  /(?:<meta\b[^>]*\b(?:name=["'](?:description|robots|twitter:[^"']+)["']|property=["'](?:og:[^"']+|article:[^"']+)["'])[^>]*>|<link\b[^>]*\brel=["'](?:canonical|alternate|prev|next)["'][^>]*>|<script\b[^>]*\bid=["']app-seo-json-ld["'][^>]*>[\s\S]*?<\/script>)/gi;

export interface BuiltCriticalFonts {
  readonly icons: string | null;
  readonly latin: string | null;
  readonly myanmar: string | null;
}

export interface OptimizeHtmlHeadOptions {
  readonly fonts: BuiltCriticalFonts;
  /** Override Myanmar locale detection; when omitted, detected from `<html lang="my...">`. */
  readonly isMyanmar?: boolean;
}

/**
 * Discovers built hashed critical WOFF2 font paths under `browserDistDir` so SSR HTML
 * responses can inject locale-aware early `<link rel="preload">` hints.
 */
export function discoverBuiltCriticalFonts(browserDistDir: string): BuiltCriticalFonts {
  const found: { icons: string | null; latin: string | null; myanmar: string | null } = {
    icons: null,
    latin: null,
    myanmar: null
  };

  if (!existsSync(browserDistDir)) {
    return found;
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
        } else if (!found.latin && LATIN_FONT_PATTERN.test(entry.name)) {
          found.latin = href;
        } else if (!found.myanmar && MYANMAR_FONT_PATTERN.test(entry.name)) {
          found.myanmar = href;
        }
      }
    }
  };

  walk(browserDistDir);
  return found;
}

/**
 * Optimizes an HTML document's `<head>` by:
 * 1. Placing locale-aware critical font `<link rel="preload">` tags directly after `<meta name="viewport">`.
 * 2. Hoisting SEO meta/link/JSON-LD tags before Angular's inlined `<style>` / stylesheet tags so crawlers
 *    and social preview bots read metadata within the first few kilobytes.
 * 3. Leaving every executable inline `<script>` untouched so CSP nonces/hashes stay valid.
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

  const desiredFontHrefs = [options.fonts.icons, isMyanmarDoc ? options.fonts.myanmar : options.fonts.latin].filter(
    (href): href is string => typeof href === 'string' && href.length > 0
  );
  const preloadMarkup = desiredFontHrefs
    .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`)
    .join('');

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

  return `${html.slice(0, headStart)}${workingHead}${html.slice(headCloseIndex)}`;
}
