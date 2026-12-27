import { Pipe, type PipeTransform, inject } from '@angular/core';

import type { FormatRelativeTimeOptions } from './language.models';
import { LanguageService } from './language.service';

@Pipe({ name: 'localizedNumber' })
export class LocalizedNumberPipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(value: number | null | undefined, options?: Intl.NumberFormatOptions, language?: string): string {
    if (value === null || value === undefined) {
      return '';
    }

    return this.languageService.formatNumber(value, options, language);
  }
}

@Pipe({ name: 'localizedDate' })
export class LocalizedDatePipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(
    value: Date | string | number | null | undefined,
    options?: Intl.DateTimeFormatOptions,
    language?: string
  ): string {
    if (value === null || value === undefined || value === '') {
      return '';
    }

    return this.languageService.formatDate(value, options, language);
  }
}

@Pipe({ name: 'localizedCurrency' })
export class LocalizedCurrencyPipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(
    value: number | null | undefined,
    currency: string,
    options?: Omit<Intl.NumberFormatOptions, 'style' | 'currency'>,
    language?: string
  ): string {
    if (value === null || value === undefined) {
      return '';
    }

    return this.languageService.formatCurrency(value, currency, options, language);
  }
}

@Pipe({ name: 'localizedRelativeTime' })
export class LocalizedRelativeTimePipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(
    value: Date | string | number | null | undefined,
    options?: FormatRelativeTimeOptions,
    language?: string
  ): string {
    if (value === null || value === undefined || value === '') {
      return '';
    }

    return this.languageService.formatRelativeTime(value, options, language);
  }
}

@Pipe({ name: 'localizedDigits' })
export class LocalizedDigitsPipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(value: string | number | null | undefined, language?: string): string {
    if (value === null || value === undefined) {
      return '';
    }

    return this.languageService.localizeDigits(String(value), language);
  }
}
