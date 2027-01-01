import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';

import { HomePlaygroundComponent } from './home-playground.component';
import { HOME_TRANSLATIONS } from './home.i18n';

interface HomeTocItem {
  readonly id: string;
  readonly label: string;
  readonly level: 2 | 3;
}

const HOME_TOC_ENTRIES: readonly { readonly id: string; readonly labelKey: string; readonly level: 2 | 3 }[] = [
  { id: 'playground-heading', labelKey: 'pages.home.playground.heading', level: 2 },
  { id: 'preferences-heading', labelKey: 'pages.home.preferences.heading', level: 3 },
  { id: 'site-term-heading', labelKey: 'pages.home.siteTerm.heading', level: 3 },
  { id: 'layout-adjustments-heading', labelKey: 'pages.home.layoutAdjustments.heading', level: 3 }
];

@Component({
  selector: 'app-home-page',
  imports: [MatButton, MatIcon, RouterLink, HomePlaygroundComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly seoService = inject(SeoService);

  protected readonly languageService = inject(LanguageService);

  protected readonly activeTocId = signal('');

  protected readonly tocHeading = computed(() => {
    this.languageService.language();
    return this.languageService.translate('pages.home.toc.heading');
  });

  protected readonly tocItems = computed<readonly HomeTocItem[]>(() => {
    this.languageService.language();
    return HOME_TOC_ENTRIES.map((entry) => ({
      id: entry.id,
      label: this.languageService.translate(entry.labelKey),
      level: entry.level
    }));
  });

  constructor() {
    for (const [lang, dict] of Object.entries(HOME_TRANSLATIONS)) {
      if (dict) {
        this.languageService.registerTranslations(lang, dict, { merge: true, overwrite: false });
      }
    }

    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.home.title',
        descriptionKey: 'pages.home.description',
        path: '/'
      });
    });

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        return;
      }

      const mainEl = this.document.getElementById('main-content');
      const resolvedScrollMargin = mainEl ? Number.parseFloat(getComputedStyle(mainEl).scrollMarginTop) : Number.NaN;
      const topOffsetPx =
        Number.isFinite(resolvedScrollMargin) && resolvedScrollMargin > 0 ? resolvedScrollMargin + 16 : 120;

      const observed = new Set<Element>();
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && entry.target.id) {
              this.activeTocId.set(entry.target.id);
              break;
            }
          }
        },
        {
          rootMargin: `-${String(Math.round(topOffsetPx))}px 0px -65% 0px`,
          threshold: 0
        }
      );

      const observeHeadings = (): void => {
        for (const item of HOME_TOC_ENTRIES) {
          const headingEl = this.document.getElementById(item.id);
          if (headingEl && !observed.has(headingEl)) {
            observed.add(headingEl);
            observer.observe(headingEl);
          }
        }
      };

      observeHeadings();

      // Re-check once after idle hydration when deferred playground headings mount in CSR
      let mutationObserver: MutationObserver | null = null;
      if (observed.size < HOME_TOC_ENTRIES.length && typeof MutationObserver !== 'undefined' && mainEl) {
        mutationObserver = new MutationObserver(() => {
          observeHeadings();
          if (observed.size >= HOME_TOC_ENTRIES.length) {
            mutationObserver?.disconnect();
            mutationObserver = null;
          }
        });
        mutationObserver.observe(mainEl, { childList: true, subtree: true });
      }

      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        mutationObserver?.disconnect();
      });
    });
  }

  protected onTocLinkClick(event: MouseEvent, sectionId: string): void {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    this.activeTocId.set(sectionId);
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const headingEl = this.document.getElementById(sectionId);
    if (headingEl && typeof headingEl.scrollIntoView === 'function') {
      headingEl.scrollIntoView({ block: 'start' });
      if (!headingEl.hasAttribute('tabindex')) {
        headingEl.setAttribute('tabindex', '-1');
      }
      headingEl.focus({ preventScroll: true });
    }
  }
}
