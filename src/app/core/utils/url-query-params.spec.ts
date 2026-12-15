import { readQueryParamFromLocation, readQueryParamFromUrl, removeQueryParamFromUrl } from './url-query-params';

describe('url-query-params utilities', () => {
  it('reads query params from URLs with or without hash fragments', () => {
    expect(readQueryParamFromUrl('/about?color-mode=dark&text-size=large#top', 'color-mode')).toBe('dark');
    expect(readQueryParamFromUrl('/about?color-mode=dark&text-size=large#top', 'text-size')).toBe('large');
    expect(readQueryParamFromUrl('/about#top', 'color-mode')).toBeNull();
    expect(readQueryParamFromUrl('/about?', 'color-mode')).toBeNull();
  });

  it('reads query params case-insensitively', () => {
    expect(readQueryParamFromUrl('/about?COLOR-MODE=DARK&Text-Size=Large', 'color-mode')).toBe('DARK');
    expect(readQueryParamFromUrl('/about?COLOR-MODE=DARK&Text-Size=Large', 'TEXT-SIZE')).toBe('Large');
    expect(readQueryParamFromLocation('/', '?LANG=my', 'lang')).toBe('my');
  });

  it('prefers routerUrl over platformSearch and falls back to platformSearch', () => {
    expect(readQueryParamFromLocation('/?color-mode=light', '?color-mode=dark', 'color-mode')).toBe('light');
    expect(readQueryParamFromLocation('/', '?color-mode=dark', 'color-mode')).toBe('dark');
    expect(readQueryParamFromLocation('/', 'color-mode=dark', 'color-mode')).toBe('dark');
    expect(readQueryParamFromLocation('/', '', 'color-mode')).toBeNull();
  });

  it('removes matching query params case-insensitively while preserving other params and hash', () => {
    expect(removeQueryParamFromUrl('/about?lang=my&color-mode=dark#team', 'lang')).toBe('/about?color-mode=dark#team');
    expect(removeQueryParamFromUrl('/about?LANG=my&Lang=en&color-mode=dark#team', 'lang')).toBe(
      '/about?color-mode=dark#team'
    );
    expect(removeQueryParamFromUrl('/about?lang=my#team', 'lang')).toBe('/about#team');
    expect(removeQueryParamFromUrl('/about?color-mode=dark', 'lang')).toBe('/about?color-mode=dark');
    expect(removeQueryParamFromUrl('/about', 'lang')).toBe('/about');
  });
});
