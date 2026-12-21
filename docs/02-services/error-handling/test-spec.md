# AppErrorHandler — Unit Test Specification

- **Test File**: `src/app/core/services/error-handling/app-error-handler.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                      | Given                                                                                                         | When                                                         | Expected                                                                                                                 |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | `unwrapError` and `errorToString`             | Nested `{ rejection }` / `{ reason }`, `Error('Boom')`, string, `{ message }`, `{ code }`, nil                | Call `unwrapError(...)` and `errorToString(...)`             | Unwraps rejection wrappers and returns normalized strings without `[object Object]`                                      |
| 2   | `isChunkLoadError` browser pattern detection  | Chromium/Firefox/Safari dynamic import errors, `Loading chunk`, `ChunkLoadError`, regular `Error`             | Call `isChunkLoadError(...)` on each                         | Returns `true` for stale chunk/dynamic import errors and `false` for normal runtime errors or `null`                     |
| 3   | `AppErrorHandler` routing to `LoggerService`  | `provideAppErrorHandler()` and a capturing `LOG_SINK`                                                         | Inject `ErrorHandler` and call `handleError(new Error(...))` | Resolved instance is `AppErrorHandler`; logs `fatal` entry to `LoggerService` and dispatches to sinks                    |
| 4   | Online chunk load reload prompt & throttling  | Online `NAVIGATOR`, mocked `WINDOW.location.reload`, and mocked `NotificationService.showKey`                 | Call `handleError(chunkError)` twice and invoke `onAction()` | Prompts once with `'common.updateAvailable'` / `'common.reload'`, tracks `chunk_load_error`, and calls `location.reload` |
| 5   | Chunk prompt suppression (offline/SSR/config) | Offline `NAVIGATOR`, `PLATFORM_ID = 'server'`, or `provideErrorHandlingConfig({ notifyOnChunkError: false })` | Call `handleError(chunkError)` in each configuration         | Logs fatal error without invoking `NotificationService.showKey`                                                          |
