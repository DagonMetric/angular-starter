import { RenderMode, type ServerRoute } from '@angular/ssr';

/**
 * Pure SPA (CSR) mode: all routes render on the client with no server-side rendering or prerendering.
 * Output goes to `dist/app/browser` for static hosting.
 * Selected via `npm run build:spa`.
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client
  }
];
