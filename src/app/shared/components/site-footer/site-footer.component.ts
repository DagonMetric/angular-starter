import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, LocalizedRoutePipe],
  template: `
    <footer class="site-footer">
      <div class="site-footer__inner">
        <p class="site-footer__copyright">
          {{
            languageService.translate('common.copyright', {
              year: currentYear,
              organization: siteConfig.brand.organizationName
            })
          }}
        </p>

        @if (siteConfig.footerLinks.length > 0) {
          <nav class="site-footer__nav no-print" [attr.aria-label]="languageService.translate('nav.footer')">
            @for (item of siteConfig.footerLinks; track item.path) {
              @if (item.external) {
                <a class="site-footer__link" [href]="item.path" target="_blank" rel="noopener noreferrer">
                  {{ languageService.translate(item.labelKey) }}
                </a>
              } @else {
                <a class="site-footer__link" [routerLink]="item.path | localizedRoute: languageService.language()">
                  {{ languageService.translate(item.labelKey) }}
                </a>
              }
            }
          </nav>
        }
      </div>
    </footer>
  `,
  styles: `
    @use 'mixins' as m;

    .site-footer {
      border-top: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--mat-sys-surface-container-low);
      padding-block: var(--app-space-5);
    }

    .site-footer__inner {
      @include m.content-container;

      display: flex;
      flex-direction: column;
      gap: var(--app-space-3);
      align-items: flex-start;

      @include m.respond-above(m.$breakpoint-tablet) {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
      }
    }

    .site-footer__copyright {
      margin: 0;
      font-size: 0.875rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .site-footer__nav {
      display: flex;
      flex-wrap: wrap;
      gap: var(--app-space-4);
    }

    .site-footer__link {
      font-size: 0.875rem;
      color: var(--mat-sys-on-surface-variant);
      text-decoration: none;

      &:hover {
        color: var(--mat-sys-primary);
        text-decoration: underline;
      }
    }
  `
})
export class SiteFooterComponent {
  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);

  protected readonly currentYear = new Date().getFullYear();
}
