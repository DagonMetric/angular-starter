# AppUpdateService — Unit Test Specification

- **Test File**: `src/app/core/services/app-update/app-update.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Provide a mock `AppUpdateAdapter` and call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                              | Given                                                                        | When                                                       | Expected                                                                                                 |
| --- | ----------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | `VERSION_READY` activation & `unrecoverable` handling | Mock `AppUpdateAdapter`, `provideAppUpdateConfig`, mock `MatSnackBar`        | Call `start()`, emit `VERSION_READY`, then `unrecoverable` | Activates update, transitions status (`'update-ready'` -> `'unrecoverable'`), logs events, notifies user |
| 2   | SSR safety / disabled without adapter                 | `PLATFORM_ID: 'server'` with no `APP_UPDATE_ADAPTER`                         | Inject `AppUpdateService` and call `checkForUpdate()`      | `isEnabled` is `false` and `checkForUpdate()` resolves to `false`                                        |
| 3   | Activation error resilience                           | Mock `AppUpdateAdapter` where `activateUpdate()` rejects once, then resolves | Emit `VERSION_READY` twice after `start()`                 | Logs error via `LoggerService`, keeps stream alive, and activates the subsequent `VERSION_READY` update  |
