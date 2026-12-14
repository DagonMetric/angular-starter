import { RenderMode, type ServerRoute } from '@angular/ssr';

/**
 * Full SSR mode: every route is rendered dynamically on the Node/Express server per request.
 * Selected via `npm run build:ssr` (or copy into `app.routes.server.ts` as your default).
 */
export const serverRoutes: ServerRoute[] = [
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
    path: '**',
    renderMode: RenderMode.Server
  }
];
