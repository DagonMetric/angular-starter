export function readQueryParamFromUrl(url: string, key: string): string | null {
  const queryStart = url.indexOf('?');
  if (queryStart === -1) {
    return null;
  }

  const hashStart = url.indexOf('#', queryStart);
  const queryString = hashStart === -1 ? url.slice(queryStart + 1) : url.slice(queryStart + 1, hashStart);

  if (!queryString) {
    return null;
  }

  const targetKey = key.toLowerCase();
  const params = new URLSearchParams(queryString);
  for (const [paramKey, paramValue] of params.entries()) {
    if (paramKey.toLowerCase() === targetKey) {
      return paramValue;
    }
  }

  return null;
}

export function readQueryParamFromLocation(routerUrl: string, platformSearch: string, key: string): string | null {
  const fromRouter = readQueryParamFromUrl(routerUrl, key);
  if (fromRouter !== null) {
    return fromRouter;
  }

  if (!platformSearch) {
    return null;
  }

  const normalizedSearch = platformSearch.startsWith('?') ? platformSearch : `?${platformSearch}`;
  return readQueryParamFromUrl(normalizedSearch, key);
}

export function removeQueryParamFromUrl(url: string, key: string): string {
  const queryStart = url.indexOf('?');
  if (queryStart === -1) {
    return url;
  }

  const hashStart = url.indexOf('#', queryStart);
  const basePath = url.slice(0, queryStart);
  const queryString = hashStart === -1 ? url.slice(queryStart + 1) : url.slice(queryStart + 1, hashStart);
  const hash = hashStart === -1 ? '' : url.slice(hashStart);

  const targetKey = key.toLowerCase();
  const params = new URLSearchParams(queryString);
  const keysToDelete: string[] = [];

  for (const paramKey of params.keys()) {
    if (paramKey.toLowerCase() === targetKey) {
      keysToDelete.push(paramKey);
    }
  }

  if (keysToDelete.length === 0) {
    return url;
  }

  for (const paramKey of keysToDelete) {
    params.delete(paramKey);
  }

  const remaining = params.toString();
  return `${basePath}${remaining ? `?${remaining}` : ''}${hash}`;
}
