import { readQueryParamFromLocation, readQueryParamFromUrl, removeQueryParamFromUrl } from './url-query-params';

describe('url-query-params utilities', () => {
  it('reads query params from URLs with or without hash fragments', () => {
    expect(readQueryParamFromUrl('/about?colorMode=dark&textSize=large#top', 'colorMode')).toBe('dark');
    expect(readQueryParamFromUrl('/about?colorMode=dark&textSize=large#top', 'textSize')).toBe('large');
    expect(readQueryParamFromUrl('/about#top', 'colorMode')).toBeNull();
    expect(readQueryParamFromUrl('/about?', 'colorMode')).toBeNull();
  });

  it('prefers routerUrl over platformSearch and falls back to platformSearch', () => {
    expect(readQueryParamFromLocation('/?colorMode=light', '?colorMode=dark', 'colorMode')).toBe('light');
    expect(readQueryParamFromLocation('/', '?colorMode=dark', 'colorMode')).toBe('dark');
    expect(readQueryParamFromLocation('/', 'colorMode=dark', 'colorMode')).toBe('dark');
    expect(readQueryParamFromLocation('/', '', 'colorMode')).toBeNull();
  });

  it('removes a single query param while preserving other params and hash', () => {
    expect(removeQueryParamFromUrl('/about?lang=my&colorMode=dark#team', 'lang')).toBe('/about?colorMode=dark#team');
    expect(removeQueryParamFromUrl('/about?lang=my#team', 'lang')).toBe('/about#team');
    expect(removeQueryParamFromUrl('/about?colorMode=dark', 'lang')).toBe('/about?colorMode=dark');
    expect(removeQueryParamFromUrl('/about', 'lang')).toBe('/about');
  });
});
