import type { Route } from '@angular/router';
import { RenderMode } from '@angular/ssr';

import { APP_CORE_CONFIG_VALUE } from '@config/app-core.config';

import { routes } from './app.routes';
import { serverRoutes as hybridServerRoutes } from './app.routes.server';
import { serverRoutes as spaServerRoutes } from './app.routes.server.spa';
import { serverRoutes as fullSsrServerRoutes } from './app.routes.server.ssr';
import { serverRoutes as staticServerRoutes } from './app.routes.server.static';

function flattenRoutes(routeList: readonly Route[]): Route[] {
  const flattened: Route[] = [];
  for (const route of routeList) {
    flattened.push(route);
    if (route.children) {
      flattened.push(...flattenRoutes(route.children));
    }
  }
  return flattened;
}

describe('Application & Server Routing Integrity', () => {
  it('does not contain external URLs or malformed route paths (leading slashes or backslashes)', () => {
    const allRoutes = flattenRoutes(routes);
    const externalPaths: string[] = [];
    const malformedPaths: string[] = [];

    for (const route of allRoutes) {
      const path = route.path;
      if (!path) {
        continue;
      }

      if (
        path.includes('://') ||
        path.startsWith('http:') ||
        path.startsWith('https:') ||
        path.startsWith('//') ||
        path.startsWith('mailto:')
      ) {
        externalPaths.push(path);
      }

      if (path.startsWith('/') || path.includes('\\')) {
        malformedPaths.push(path);
      }
    }

    expect(externalPaths).toEqual([]);
    expect(malformedPaths).toEqual([]);
  });

  it('resolves every lazy loadComponent route cleanly', async () => {
    const lazyRoutes = flattenRoutes(routes).filter((route) => typeof route.loadComponent === 'function');
    expect(lazyRoutes.length).toBeGreaterThan(0);

    for (const route of lazyRoutes) {
      const loaded = await route.loadComponent?.();
      expect(loaded).toBeTruthy();
    }
  });

  it('keeps localized client routes and multi-mode server route presets aligned', () => {
    const defaultLang = APP_CORE_CONFIG_VALUE.defaultLanguage;
    const nonDefaultCodes = APP_CORE_CONFIG_VALUE.supportedLanguages
      .map((lang) => lang.code)
      .filter((code) => code !== defaultLang);

    const unprefixedRoot = routes.find((route) => route.path === '');
    expect(unprefixedRoot?.children).toBeDefined();

    const staticChildPaths = (unprefixedRoot?.children ?? [])
      .map((child) => child.path ?? '')
      .filter((path) => path !== '**' && path !== '404');

    const expectedLocalizedPaths: string[] = [
      ...staticChildPaths,
      ...nonDefaultCodes.flatMap((code) =>
        staticChildPaths.map((childPath) => (childPath ? `${code}/${childPath}` : code))
      )
    ];

    for (const code of nonDefaultCodes) {
      expect(routes.some((route) => route.path === code)).toBe(true);
    }

    for (const expectedPath of expectedLocalizedPaths) {
      expect(hybridServerRoutes.find((r) => r.path === expectedPath)?.renderMode).toBe(RenderMode.Prerender);
      expect(staticServerRoutes.find((r) => r.path === expectedPath)?.renderMode).toBe(RenderMode.Prerender);
      expect(fullSsrServerRoutes.find((r) => r.path === expectedPath)?.renderMode).toBe(RenderMode.Server);
    }

    expect(hybridServerRoutes.find((r) => r.path === '**')).toEqual({
      path: '**',
      renderMode: RenderMode.Server,
      status: 404
    });
    expect(fullSsrServerRoutes.find((r) => r.path === '**')).toEqual({
      path: '**',
      renderMode: RenderMode.Server,
      status: 404
    });
    expect(spaServerRoutes).toEqual([{ path: '**', renderMode: RenderMode.Client }]);
  });
});
