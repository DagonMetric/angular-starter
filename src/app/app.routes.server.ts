import { RenderMode, type ServerRoute } from '@angular/ssr';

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
