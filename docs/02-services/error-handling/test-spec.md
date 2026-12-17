# AppErrorHandler — Unit Test Specification

- **Test File**: `src/app/core/services/error-handling/app-error-handler.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                     | Given                                                                              | When                                                         | Expected                                                                                              |
| --- | -------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| 1   | `errorToString` normalization                | `Error('Boom')`, `'Plain message'`, `{ message }`, `{ code }`, `null`, `undefined` | Call `errorToString(...)` on each                            | Returns `'Boom'`, `'Plain message'`, `'Object error'`, `'{"code":500}'`, `'null'`, `'undefined'`      |
| 2   | `AppErrorHandler` routing to `LoggerService` | `provideAppErrorHandler()` and a capturing `LOG_SINK`                              | Inject `ErrorHandler` and call `handleError(new Error(...))` | Resolved instance is `AppErrorHandler`; logs `fatal` entry to `LoggerService` and dispatches to sinks |
