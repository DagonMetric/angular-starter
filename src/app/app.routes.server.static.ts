import { RenderMode, type ServerRoute } from '@angular/ssr';

/**
 * Prerendered (SSG / Static) mode: static routes are prerendered at build time into `dist/app/browser`,
 * and unknown routes fall back to client-side rendering (no Node SSR server required).
 * Selected via `npm run build:static`.
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'about',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'privacy',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'terms',
    renderMode: RenderMode.Prerender
  },
  {
    path: '404',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'my',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'my/about',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'my/privacy',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'my/terms',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'my/404',
    renderMode: RenderMode.Prerender
  },
  {
    path: '**',
    renderMode: RenderMode.Client
  }
];
