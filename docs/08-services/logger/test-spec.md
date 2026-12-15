# LoggerService — Unit Test Specification

- **Test File**: `src/app/core/services/logger/logger.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                        | Given                                                         | When                                                         | Expected                                                                                         |
| --- | ----------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| 1   | `minLevel` filtering and `clear()`              | `provideLoggerConfig({ minLevel: 'warn' })`                   | Log `debug`, `info`, `warn` (with context), `error`, `fatal` | Only `['warn', 'error', 'fatal']` recorded with context preserved; `clear()` empties `entries()` |
| 2   | `maxEntries` ring buffer cap                    | `provideLoggerConfig({ minLevel: 'debug', maxEntries: 2 })`   | Log `'first'`, `'second'`, `'third'`                         | `entries()` retains only `['second', 'third']`                                                   |
| 3   | Multiple `LOG_SINK` providers & error isolation | One throwing sink and one capturing sink via `provideLogSink` | Call `logger.error('something failed', { code: 'E_TEST' })`  | Throwing sink is isolated; second sink receives the entry with `level: 'error'` and `context`    |
