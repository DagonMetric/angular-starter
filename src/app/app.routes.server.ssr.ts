import { RenderMode, type ServerRoute } from '@angular/ssr';

/**
 * Full SSR mode: every route is rendered dynamically on the Node/Express server per request.
 * Selected via `npm run build:ssr` (or copy into `app.routes.server.ts` as your default).
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '',
    renderMode: RenderMode.Server
  },
  {
    path: 'about',
    renderMode: RenderMode.Server
  },
  {
    path: 'privacy',
    renderMode: RenderMode.Server
  },
  {
    path: 'terms',
    renderMode: RenderMode.Server
  },
  {
    path: 'my',
    renderMode: RenderMode.Server
  },
  {
    path: 'my/about',
    renderMode: RenderMode.Server
  },
  {
    path: 'my/privacy',
    renderMode: RenderMode.Server
  },
  {
    path: 'my/terms',
    renderMode: RenderMode.Server
  },
  {
    path: '404',
    renderMode: RenderMode.Server,
    status: 404
  },
  {
    path: 'my/404',
    renderMode: RenderMode.Server,
    status: 404
  },
  {
    path: 'my/**',
    renderMode: RenderMode.Server,
    status: 404
  },
  {
    path: '**',
    renderMode: RenderMode.Server,
    status: 404
  }
];
