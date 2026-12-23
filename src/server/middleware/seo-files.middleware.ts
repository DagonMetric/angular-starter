import type { NextFunction, Request, Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface SeoFilesMiddlewareOptions {
  readonly browserDistFolder: string;
  readonly siteUrl: string;
  readonly readFile?: (filePath: string) => string | null;
}

function normalizeHttpUrl(rawUrl: string | undefined): string | null {
  const normalized = rawUrl?.trim().replace(/\/+$/, '');
  if (!normalized) {
    return null;
  }

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
}

export function resolveRuntimeSiteUrl(defaultSiteUrl: string, rawEnvValue?: string): string {
  return normalizeHttpUrl(rawEnvValue) ?? defaultSiteUrl.trim().replace(/\/+$/, '');
}

function replaceUrlOrigin(rawUrl: string, targetSiteUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return rawUrl;
    }
    return `${targetSiteUrl}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return rawUrl;
  }
}

export function rewriteRobotsTxtSiteUrl(content: string, siteUrl: string): string {
  const normalized = normalizeHttpUrl(siteUrl);
  if (!normalized) {
    return content;
  }

  return content.replace(
    /^([ \t]*Sitemap:[ \t]*)(https?:\/\/\S+)/gim,
    (_match, prefix: string, url: string) => `${prefix}${replaceUrlOrigin(url, normalized)}`
  );
}

export function rewriteSitemapXmlSiteUrl(content: string, siteUrl: string): string {
  const normalized = normalizeHttpUrl(siteUrl);
  if (!normalized) {
    return content;
  }

  const withUpdatedLoc = content.replace(
    /(<loc>\s*)(https?:\/\/[^<\s]+)(\s*<\/loc>)/gi,
    (_match, open: string, url: string, close: string) => `${open}${replaceUrlOrigin(url, normalized)}${close}`
  );

  return withUpdatedLoc.replace(
    /(\bhref\s*=\s*)(["'])(https?:\/\/[^"']+)\2/gi,
    (_match, attr: string, quote: string, url: string) => `${attr}${quote}${replaceUrlOrigin(url, normalized)}${quote}`
  );
}

function defaultReadFile(filePath: string): string | null {
  if (!existsSync(filePath)) {
    return null;
  }
  return readFileSync(filePath, 'utf8');
}

/**
 * Serves `/robots.txt` and `/sitemap.xml` with URLs synchronized to the active
 * `siteUrl` (sourced from `SITE_CONFIG_VALUE.siteUrl` / `environment.siteUrl`
 * with optional runtime `SITE_URL` override).
 */
export function createSeoFilesMiddleware(options: SeoFilesMiddlewareOptions) {
  const readFile = options.readFile ?? defaultReadFile;
  const normalizedSiteUrl = options.siteUrl.trim().replace(/\/+$/, '');

  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const requestPath = req.path.toLowerCase();
    if (requestPath !== '/robots.txt' && requestPath !== '/sitemap.xml') {
      next();
      return;
    }

    const isRobots = requestPath === '/robots.txt';
    const filePath = join(options.browserDistFolder, isRobots ? 'robots.txt' : 'sitemap.xml');
    const rawContent = readFile(filePath);
    if (rawContent === null) {
      next();
      return;
    }

    const rewritten = isRobots
      ? rewriteRobotsTxtSiteUrl(rawContent, normalizedSiteUrl)
      : rewriteSitemapXmlSiteUrl(rawContent, normalizedSiteUrl);

    res.setHeader('Content-Type', isRobots ? 'text/plain; charset=utf-8' : 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.status(200).send(rewritten);
  };
}
