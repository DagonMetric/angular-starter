# AppUpdateService

Reusable, SSR-safe Angular v22+ PWA update service that checks for Service Worker updates on `ApplicationRef.isStable` + periodic interval, activates ready versions, logs lifecycle events via `LoggerService`, and displays localized reload prompts via `NotificationService` — without forcing `@angular/service-worker` as a hard dependency on non-PWA projects.

## 1. Requirements

1. **Zero Forced PWA Dependency**: Uses a structural `AppUpdateAdapter` interface (`APP_UPDATE_ADAPTER` token + `provideAppUpdateAdapter()`) directly compatible with Angular's `SwUpdate`. Non-PWA apps incur zero `@angular/service-worker` bundle overhead.
2. **Lifecycle Checks**: When `start()` is called in the browser with an enabled adapter, waits for `ApplicationRef.isStable`, then polls `checkForUpdate()` every `checkIntervalMs` (default `DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS = 6 hours`).
3. **Activation & Notification**: Activates `VERSION_READY` updates, sets `status()` to `'update-ready'`, tracks `app_update_ready` via `LoggerService`, and shows a localized reload prompt via `NotificationService`. Handles `unrecoverable` events by logging `fatal` and prompting reload.
4. **SSR Safety & Cleanup**: Stays disabled on SSR and cleans up all RxJS subscriptions on `stop()` or `DestroyRef.onDestroy`.

## 2. Architecture & File Layout

```text
src/app/core/services/app-update/
├── app-update.models.ts       # AppUpdateStatus, DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS, AppUpdateVersionEvent, AppUpdateUnrecoverableEvent, AppUpdateAdapter, AppUpdateConfig, APP_UPDATE_ADAPTER, APP_UPDATE_CONFIG, provideAppUpdateAdapter(), provideAppUpdateConfig()
├── app-update.service.ts      # @Service() singleton AppUpdateService implementation
└── app-update.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service       | Source                                             | Optional | Purpose                                         |
| --------------------- | -------------------------------------------------- | -------- | ----------------------------------------------- |
| `PLATFORM_ID`         | `@angular/core`                                    | No       | Guard browser-only update polling               |
| `DestroyRef`          | `@angular/core`                                    | No       | Stop polling and complete subject on destroy    |
| `ApplicationRef`      | `@angular/core`                                    | No       | Wait for `isStable` before initial check        |
| `WINDOW`              | `@core/tokens/browser-tokens`                      | No       | Trigger `location.reload()` safely              |
| `LoggerService`       | `@core/services/logger/logger.service`             | No       | Log update checks, errors, and events           |
| `NotificationService` | `@core/services/notification/notification.service` | No       | Show localized reload snackbar prompt           |
| `APP_UPDATE_ADAPTER`  | `./app-update.models`                              | Yes      | Adapter (e.g. Angular `SwUpdate`)               |
| `APP_UPDATE_CONFIG`   | `./app-update.models`                              | Yes      | Optional interval and translation key overrides |

## 3. Public API

### Models (`app-update.models.ts`)

- `type AppUpdateStatus = 'idle' | 'update-ready' | 'unrecoverable'`
- `const DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS = 1000 * 60 * 60 * 6`
- `interface AppUpdateVersionEvent`, `interface AppUpdateUnrecoverableEvent`, `interface AppUpdateAdapter`, `interface AppUpdateConfig`
- `const APP_UPDATE_ADAPTER: InjectionToken<AppUpdateAdapter>`
- `const APP_UPDATE_CONFIG: InjectionToken<AppUpdateConfig>`
- `function provideAppUpdateAdapter(factory: () => AppUpdateAdapter | null | undefined): EnvironmentProviders`
- `function provideAppUpdateConfig(config: AppUpdateConfig): EnvironmentProviders`

### Service (`AppUpdateService`)

- `readonly checkIntervalMs: number`
- `readonly isEnabled: boolean`
- `readonly status: Signal<AppUpdateStatus>`
- `start(): void`, `checkForUpdate(): Promise<boolean>`, `reload(): void`, `stop(): void`

## 4. Usage Example (After `ng add @angular/pwa`)

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() }),
    provideAppUpdateAdapter(() => inject(SwUpdate)),
    provideAppInitializer(() => {
      inject(AppUpdateService).start();
    })
  ]
};
```
