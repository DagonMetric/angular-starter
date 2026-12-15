# LoggerService & AppErrorHandler — Unit Test Specification

- **Test File**: `src/app/core/services/logger/logger.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                        | Given                                                         | When                                                         | Expected                                                                                              |
| --- | ----------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| 1   | `errorToString` normalization                   | `Error('Boom')`, `'Plain message'`, `{ message }`, `{ code }` | Call `errorToString(...)` on each                            | Returns `'Boom'`, `'Plain message'`, `'Object error'`, `'{"code":500}'`                               |
| 2   | `minLevel` filtering and `clear()`              | `provideLoggerConfig({ minLevel: 'warn' })`                   | Log `debug`, `info`, `warn` (with context), `error`, `fatal` | Only `['warn', 'error', 'fatal']` recorded with context preserved; `clear()` empties `entries()`      |
| 3   | `maxEntries` ring buffer cap                    | `provideLoggerConfig({ minLevel: 'debug', maxEntries: 2 })`   | Log `'first'`, `'second'`, `'third'`                         | `entries()` retains only `['second', 'third']`                                                        |
| 4   | Multiple `LOG_SINK` providers & error isolation | One throwing sink and one capturing sink via `provideLogSink` | Call `logger.error('something failed', { code: 'E_TEST' })`  | Throwing sink is isolated; second sink receives the entry with `level: 'error'` and `context`         |
| 5   | `AppErrorHandler` routing to `LoggerService`    | `provideAppErrorHandler()` and a capturing `LOG_SINK`         | Inject `ErrorHandler` and call `handleError(new Error(...))` | Resolved instance is `AppErrorHandler`; logs `fatal` entry to `LoggerService` and dispatches to sinks |
