# NotificationService — Unit Test Specification

- **Test File**: `src/app/core/services/notification/notification.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Mock `MatSnackBar` and call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                                           | Given                                                         | When                                                                       | Expected                                                                                              |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | `showKey`, `error`, `dismiss`, config options, and `onAction` hook | Mock `MatSnackBar`, `provideNotificationConfig`, translations | Call `showKey(..., { kind: 'success', onAction })`, `error()`, `dismiss()` | Translates message/action, applies politeness (`polite`/`assertive`) & `panelClass`, fires `onAction` |
| 2   | SSR safety on server platform                                      | `PLATFORM_ID: 'server'`, mock `MatSnackBar`                   | Call `info('Server notice')`                                               | Returns `null`, records `lastNotification()`, and never calls `MatSnackBar.open()`                    |
