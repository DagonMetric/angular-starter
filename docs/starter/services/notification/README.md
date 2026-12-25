# NotificationService

Reusable, SSR-safe Angular v22+ notification service wrapping Angular Material's `MatSnackBar` with localized message/action lookup via `LanguageService`, semantic kinds (`info`, `success`, `warn`, `error`), ARIA politeness defaults (`assertive` for errors, `polite` otherwise), and a `lastNotification` signal.

## 1. Requirements

1. **SSR Safety**: Records `lastNotification` safely on every platform, but guards `MatSnackBar.open(...)` and `dismiss()` with `isPlatformBrowser(PLATFORM_ID)` so server rendering never invokes browser overlays.
2. **Localized Helpers & Reactive Language Updates**: `showKey(messageKey, options?, params?)` and `options.actionLabelKey` translate via `LanguageService.translate(...)`, and automatically re-translate any currently open localized snackbar (such as persistent `durationMs: 0` app-update prompts) when `LanguageService.language()` or translation dictionaries change until the snackbar is dismissed.
3. **Accessibility**: Automatically uses `politeness: 'assertive'` for `'error'` notifications and `'polite'` for others (overridable via `options.politeness`).
4. **Configurable Defaults**: Allows configuring default duration and positioning via `NOTIFICATION_CONFIG` (`provideNotificationConfig()`).

## 2. Architecture & File Layout

```text
src/app/core/services/notification/
├── notification.models.ts       # NotificationKind, NotificationPoliteness, DEFAULT_NOTIFICATION_DURATION_MS, NotificationOptions, NotificationRecord, NotificationConfig, NOTIFICATION_CONFIG, provideNotificationConfig()
├── notification.service.ts      # @Service() singleton NotificationService implementation
└── notification.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service       | Source                                     | Optional | Purpose                                            |
| --------------------- | ------------------------------------------ | -------- | -------------------------------------------------- |
| `PLATFORM_ID`         | `@angular/core`                            | No       | Guard browser-only `MatSnackBar` calls             |
| `MatSnackBar`         | `@angular/material/snack-bar`              | No       | Render Material snackbar notifications             |
| `LanguageService`     | `@core/services/language/language.service` | No       | Translate message and action label keys            |
| `NOTIFICATION_CONFIG` | `./notification.models`                    | Yes      | Optional default duration and snackbar positioning |

## 3. Public API

### Models (`notification.models.ts`)

- `type NotificationKind = 'info' | 'success' | 'warn' | 'error'`
- `type NotificationPoliteness = 'off' | 'polite' | 'assertive'`
- `const DEFAULT_NOTIFICATION_DURATION_MS = 4000`
- `interface NotificationOptions`, `interface NotificationRecord`, `interface NotificationConfig`
- `const NOTIFICATION_CONFIG: InjectionToken<NotificationConfig>`
- `function provideNotificationConfig(config: NotificationConfig): EnvironmentProviders`

### Service (`NotificationService`)

- `readonly defaultDurationMs: number`
- `readonly lastNotification: Signal<NotificationRecord | null>`
- `show(message: string, options?: NotificationOptions): MatSnackBarRef<TextOnlySnackBar> | null`
- `showKey(messageKey: string, options?: NotificationOptions, params?: TranslationParams): MatSnackBarRef<TextOnlySnackBar> | null`
- `info()`, `success()`, `warn()`, `error()`, `dismiss()`

## 4. Usage Example

```ts
private readonly notification = inject(NotificationService);
this.notification.showKey('common.saved', { kind: 'success' });
```
