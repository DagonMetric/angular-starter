import { Pipe, type PipeTransform, inject } from '@angular/core';

import { LanguageService } from './language.service';

@Pipe({ name: 'localizedRoute' })
export class LocalizedRoutePipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(path: string, language?: string): string {
    return this.languageService.localizePath(path, language);
  }
}
