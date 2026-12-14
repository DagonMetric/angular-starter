import { Component, inject } from '@angular/core';

import { SITE_CONFIG } from '@core/tokens/site-config.token';
import { NavRailLayoutComponent } from '@layouts/nav-rail/nav-rail-layout.component';
import { TopbarDrawerLayoutComponent } from '@layouts/topbar-drawer/topbar-drawer-layout.component';

@Component({
  selector: 'app-master-layout',
  imports: [TopbarDrawerLayoutComponent, NavRailLayoutComponent],
  template: `
    @switch (layout) {
      @case ('nav-rail') {
        <app-nav-rail-layout />
      }
      @case ('topbar-drawer') {
        <app-topbar-drawer-layout />
      }
      @default {
        <app-topbar-drawer-layout />
      }
    }
  `
})
export class MasterLayoutComponent {
  private readonly siteConfig = inject(SITE_CONFIG);

  protected readonly layout = this.siteConfig.layout;
}
