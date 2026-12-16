import { TestBed } from '@angular/core/testing';

import { APP_DEBUG_MODE, provideDebugModeConfig } from './debug-mode.token';

describe('debug-mode.token', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('defaults to true in dev mode and respects forceEnabled overrides', () => {
    TestBed.configureTestingModule({});
    expect(TestBed.inject(APP_DEBUG_MODE)).toBe(true);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideDebugModeConfig({ forceEnabled: false })]
    });
    expect(TestBed.inject(APP_DEBUG_MODE)).toBe(false);
  });
});
