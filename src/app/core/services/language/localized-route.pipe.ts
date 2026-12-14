import { Pipe, type PipeTransform, inject } from '@angular/core';

import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { buildLocalizedPath } from './language.models';

@Pipe({ name: 'localizedRoute' })
export class LocalizedRoutePipe implements PipeTransform {
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly supportedCodes = this.siteConfig.supportedLanguages.map((lang) => lang.code);

  transform(path: string, language: string): string {
    return buildLocalizedPath(path, language, this.siteConfig.defaultLanguage, this.supportedCodes);
  }
}
