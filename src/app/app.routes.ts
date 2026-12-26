import type { Routes } from '@angular/router';

import { StarterLayoutComponent } from '@layouts/starter-layout/starter-layout.component';

const localizedPageRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    data: { fullBleedMain: true },
    loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage)
  },
  {
    path: 'about',
    loadComponent: () => import('./pages/about/about.page').then((m) => m.AboutPage)
  },
  {
    path: 'privacy',
    loadComponent: () => import('./pages/privacy/privacy.page').then((m) => m.PrivacyPage)
  },
  {
    path: 'terms',
    loadComponent: () => import('./pages/terms/terms.page').then((m) => m.TermsPage)
  },
  {
    path: '404',
    loadComponent: () => import('./pages/not-found/not-found.page').then((m) => m.NotFoundPage)
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found.page').then((m) => m.NotFoundPage)
  }
];

export const routes: Routes = [
  {
    path: 'my',
    component: StarterLayoutComponent,
    children: localizedPageRoutes
  },
  {
    path: '',
    component: StarterLayoutComponent,
    children: localizedPageRoutes
  }
];
