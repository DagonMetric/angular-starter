import { Component, inject } from '@angular/core';

import { SITE_CONFIG } from '@core/tokens/site-config.token';
import { NavRailLayoutComponent } from '@layouts/nav-rail/nav-rail-layout.component';
import { Topbar1LayoutComponent } from '@layouts/topbar-1/topbar-1-layout.component';

@Component({
  selector: 'app-master-layout',
  imports: [Topbar1LayoutComponent, NavRailLayoutComponent],
  template: `
    @switch (layout) {
      @case ('nav-rail') {
        <app-nav-rail-layout />
      }
      @case ('topbar-1') {
        <app-topbar-1-layout />
      }
      @default {
        <app-topbar-1-layout />
      }
    }
  `
})
export class MasterLayoutComponent {
  private readonly siteConfig = inject(SITE_CONFIG);

  protected readonly layout = this.siteConfig.layout;
}
