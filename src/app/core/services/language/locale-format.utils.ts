const NUMBERING_SYSTEM_DIGITS: Readonly<Partial<Record<string, readonly string[]>>> = {
  arab: ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'],
  arabext: ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'],
  beng: ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'],
  deva: ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'],
  khmr: ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'],
  laoo: ['໐', '໑', '໒', '໓', '໔', '໕', '໖', '໗', '໘', '໙'],
  mymr: ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'],
  shn: ['႐', '႑', '႒', '႓', '႔', '႕', '႖', '႗', '႘', '႙'],
  thai: ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙']
};

const DEFAULT_NUMBERING_SYSTEM_BY_LANGUAGE: Readonly<Partial<Record<string, string>>> = {
  my: 'mymr'
};

const MYANMAR_MONTHS: readonly string[] = [
  'ဇန်နဝါရီ',
  'ဖေဖော်ဝါရီ',
  'မတ်',
  'ဧပြီ',
  'မေ',
  'ဇွန်',
  'ဇူလိုင်',
  'ဩဂုတ်',
  'စက်တင်ဘာ',
  'အောက်တိုဘာ',
  'နိုဝင်ဘာ',
  'ဒီဇင်ဘာ'
];

const MYANMAR_WEEKDAYS: Readonly<Partial<Record<string, string>>> = {
  Sun: 'တနင်္ဂနွေ',
  Mon: 'တနင်္လာ',
  Tue: 'အင်္ဂါ',
  Wed: 'ဗုဒ္ဓဟူး',
  Thu: 'ကြာသပတေး',
  Fri: 'သောကြာ',
  Sat: 'စနေ'
};

/**
 * Extracts a BCP-47 Unicode numbering system subtag (e.g. `my-MM-u-nu-mymr` -> `'mymr'`).
 */
export function extractNumberingSystem(locale: string): string | undefined {
  const match = /-u-(?:[a-z0-9-]+-)?nu-([a-z0-9]+)/i.exec(locale);
  return match?.[1]?.toLowerCase();
}

/**
 * Returns `true` when the BCP-47 locale tag's primary language subtag is Myanmar (`my`).
 */
export function isMyanmarLocale(locale: string): boolean {
  return /^my(?:$|[-_])/i.test(locale.trim());
}

/**
 * Converts ASCII digits (`0`–`9`) in any string (version numbers, counters, formatted dates)
 * to the numbering system resolved from `numberingSystem`, `locale`'s `-u-nu-*` subtag, or
 * the primary language's default numbering system (e.g. `my` -> `mymr` `၀–၉`).
 */
export function localizeDigitsForLocale(value: string, locale: string, numberingSystem?: string): string {
  const primaryLang = locale.trim().split(/[-_]/, 1)[0]?.toLowerCase() ?? '';
  const resolvedSystem =
    numberingSystem?.trim().toLowerCase() ||
    extractNumberingSystem(locale) ||
    DEFAULT_NUMBERING_SYSTEM_BY_LANGUAGE[primaryLang];

  if (!resolvedSystem || resolvedSystem === 'latn') {
    return value;
  }

  const digits = NUMBERING_SYSTEM_DIGITS[resolvedSystem];
  if (!digits) {
    return value;
  }

  return value.replace(/[0-9]/g, (digit) => digits[Number(digit)]);
}

/**
 * Formats a `Date` deterministically in Myanmar (`my`) using full Myanmar month/weekday names
 * and localized numerals so SSR (Node.js) and all browsers (including Chromium/Safari builds
 * without bundled `my` ICU locale data) render identical, natural Myanmar dates.
 */
export function formatMyanmarDate(date: Date, options: Intl.DateTimeFormatOptions, locale: string): string {
  const partsFormatter = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    ...(options.timeZone ? { timeZone: options.timeZone } : {})
  });

  const partsMap = new Map<string, string>();
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      partsMap.set(part.type, part.value);
    }
  }

  const year = partsMap.get('year') ?? String(date.getUTCFullYear());
  const monthNumber = Number(partsMap.get('month') ?? date.getUTCMonth() + 1);
  const monthName = MYANMAR_MONTHS[monthNumber - 1] ?? String(monthNumber);
  const day = partsMap.get('day') ?? String(date.getUTCDate());
  const weekdayKey = partsMap.get('weekday') ?? '';
  const weekdayName = MYANMAR_WEEKDAYS[weekdayKey] ?? '';
  const rawHour = partsMap.get('hour') ?? '00';
  const hours = rawHour === '24' ? '00' : rawHour.padStart(2, '0');
  const minutes = (partsMap.get('minute') ?? '00').padStart(2, '0');
  const seconds = (partsMap.get('second') ?? '00').padStart(2, '0');

  const hasExplicitDateParts =
    options.year !== undefined ||
    options.month !== undefined ||
    options.day !== undefined ||
    options.weekday !== undefined;
  const hasExplicitTimeParts =
    options.hour !== undefined || options.minute !== undefined || options.second !== undefined;

  const showDate =
    options.dateStyle !== undefined || hasExplicitDateParts || (!options.timeStyle && !hasExplicitTimeParts);
  const showTime = options.timeStyle !== undefined || hasExplicitTimeParts;

  let dateText = '';
  if (showDate) {
    const useNumericDate =
      options.dateStyle === 'short' ||
      (!options.dateStyle && (options.month === 'numeric' || options.month === '2-digit'));

    if (useNumericDate) {
      const numericParts: string[] = [];
      if (!hasExplicitDateParts || options.day !== undefined) {
        numericParts.push(day);
      }
      if (!hasExplicitDateParts || options.month !== undefined) {
        numericParts.push(String(monthNumber));
      }
      if (!hasExplicitDateParts || options.year !== undefined) {
        numericParts.push(year);
      }
      dateText = numericParts.join('/');
    } else {
      const dateTokens: string[] = [];
      if (!hasExplicitDateParts || options.year !== undefined) {
        dateTokens.push(year);
      }
      if (!hasExplicitDateParts || options.month !== undefined) {
        dateTokens.push(monthName);
      }
      if (!hasExplicitDateParts || options.day !== undefined) {
        dateTokens.push(day);
      }
      dateText = dateTokens.join(' ');
    }

    const includeWeekday = options.dateStyle === 'full' || options.weekday !== undefined;
    if (includeWeekday && weekdayName) {
      dateText = dateText ? `${weekdayName}၊ ${dateText}` : weekdayName;
    }
  }

  let timeText = '';
  if (showTime) {
    const includeSeconds =
      options.second !== undefined ||
      options.timeStyle === 'medium' ||
      options.timeStyle === 'long' ||
      options.timeStyle === 'full';
    timeText = includeSeconds ? `${hours}:${minutes}:${seconds}` : `${hours}:${minutes}`;
  }

  const combinedBase = dateText && timeText ? `${dateText}၊ ${timeText}` : dateText || timeText;
  const localizedBase = localizeDigitsForLocale(combinedBase, locale, options.numberingSystem);

  const includeTimeZone =
    options.timeZoneName !== undefined || options.timeStyle === 'long' || options.timeStyle === 'full';
  if (!includeTimeZone) {
    return localizedBase;
  }

  const tzNameStyle = options.timeZoneName ?? (options.timeStyle === 'full' ? 'long' : 'short');
  const tzPart = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    timeZoneName: tzNameStyle,
    ...(options.timeZone ? { timeZone: options.timeZone } : {})
  })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')?.value;

  return tzPart ? `${localizedBase} ${tzPart}` : localizedBase;
}
