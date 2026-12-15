import { Component, DOCUMENT, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { WINDOW } from '@core/tokens/browser-tokens';

import {
  DEFAULT_SCROLL_SPY_CLASS,
  DEFAULT_SCROLL_SPY_CONTAINER_ATTR,
  provideScrollSpyConfig
} from './scroll-spy.models';
import { ScrollSpyService } from './scroll-spy.service';

@Component({ selector: 'app-scroll-spy-test-dummy', template: '' })
class ScrollSpyTestDummyComponent {}

interface MockWindowController {
  windowMock: Window;
  setScrollY: (y: number) => void;
  dispatchScroll: () => void;
}

function createMockWindow(initialScrollY = 0, innerHeight = 800): MockWindowController {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  let currentScrollY = initialScrollY;

  const windowMock = {
    get scrollY() {
      return currentScrollY;
    },
    innerHeight,
    addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type)?.add(listener);
    },
    removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
      listeners.get(type)?.delete(listener);
    },
    getComputedStyle: (el: Element) => ({
      overflowY: (el as HTMLElement).style.overflowY || 'visible'
    }),
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    },
    cancelAnimationFrame: () => {
      // no-op
    }
  } as unknown as Window;

  return {
    windowMock,
    setScrollY: (y: number) => {
      currentScrollY = y;
    },
    dispatchScroll: () => {
      const event = new Event('scroll');
      for (const listener of listeners.get('scroll') ?? []) {
        if (typeof listener === 'function') {
          listener(event);
        } else {
          listener.handleEvent(event);
        }
      }
    }
  };
}

describe('ScrollSpyService', () => {
  const createdElements: HTMLElement[] = [];

  function trackElement<T extends HTMLElement>(el: T): T {
    createdElements.push(el);
    return el;
  }

  afterEach(() => {
    for (const el of createdElements) {
      el.remove();
    }
    createdElements.length = 0;

    const doc = TestBed.inject(DOCUMENT);
    doc.documentElement.classList.remove(DEFAULT_SCROLL_SPY_CLASS, 'custom-scrolled', 'is-down', 'is-up', 'is-bottom');
    doc.body.classList.remove(DEFAULT_SCROLL_SPY_CLASS, 'custom-scrolled', 'is-down', 'is-up', 'is-bottom');
    TestBed.resetTestingModule();
  });

  it('initializes with default configuration and unscrolled state', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.scrolledClass).toBe('app-scrolled');
    expect(service.classTarget).toBe('documentElement');
    expect(service.threshold).toBe(16);
    expect(service.resetThreshold).toBe(0);
    expect(service.isScrolled()).toBe(false);
    expect(service.scrollY()).toBe(0);
    expect(service.direction()).toBe('none');
    expect(service.enabled()).toBe(true);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(false);
  });

  it('adds scrolled class on documentElement when window scrolls past threshold and removes it at resetThreshold', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    mockWin.setScrollY(16);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(false);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(false);

    mockWin.setScrollY(40);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(40);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);

    mockWin.setScrollY(0);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(false);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(false);
  });

  it('applies hysteresis between threshold and resetThreshold to prevent header-shrink flicker', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideScrollSpyConfig({ threshold: 24, resetThreshold: 4 })
      ]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    mockWin.setScrollY(30);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(true);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);

    // Scrolling back into the hysteresis band (between 4 and 24) stays scrolled
    mockWin.setScrollY(12);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(true);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);

    // Dropping to or below resetThreshold exits scrolled state
    mockWin.setScrollY(4);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(false);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(false);
  });

  it('ignores scroll events on unrelated inner containers', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    const innerBox = trackElement(doc.createElement('div'));
    doc.body.appendChild(innerBox);
    innerBox.scrollTop = 200;
    innerBox.dispatchEvent(new Event('scroll'));

    expect(service.isScrolled()).toBe(false);
    expect(service.scrollY()).toBe(0);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(false);
  });

  it('supports body classTarget and custom scrolledClass via provideScrollSpyConfig', () => {
    const mockWin = createMockWindow(50);
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideScrollSpyConfig({
          classTarget: 'body',
          scrolledClass: 'custom-scrolled',
          threshold: 10
        })
      ]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.isScrolled()).toBe(true);
    expect(doc.body.classList.contains('custom-scrolled')).toBe(true);
    expect(doc.documentElement.classList.contains('custom-scrolled')).toBe(false);
  });

  it('tracks scroll direction and toggles optional scrollingDownClass and scrollingUpClass', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideScrollSpyConfig({
          scrollingDownClass: 'is-down',
          scrollingUpClass: 'is-up',
          threshold: 10,
          directionThreshold: 5
        })
      ]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    mockWin.setScrollY(50);
    mockWin.dispatchScroll();
    expect(service.direction()).toBe('down');
    expect(doc.documentElement.classList.contains('is-down')).toBe(true);
    expect(doc.documentElement.classList.contains('is-up')).toBe(false);

    mockWin.setScrollY(30);
    mockWin.dispatchScroll();
    expect(service.direction()).toBe('up');
    expect(doc.documentElement.classList.contains('is-up')).toBe(true);
    expect(doc.documentElement.classList.contains('is-down')).toBe(false);

    mockWin.setScrollY(0);
    mockWin.dispatchScroll();
    expect(service.direction()).toBe('none');
    expect(doc.documentElement.classList.contains('is-up')).toBe(false);
    expect(doc.documentElement.classList.contains('is-down')).toBe(false);
  });

  it('auto-detects an element marked with data-scroll-spy-container', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const doc = TestBed.inject(DOCUMENT);
    const container = trackElement(doc.createElement('div'));
    container.setAttribute(DEFAULT_SCROLL_SPY_CONTAINER_ATTR, '');
    doc.body.appendChild(container);

    const service = TestBed.inject(ScrollSpyService);

    container.scrollTop = 64;
    container.dispatchEvent(new Event('scroll'));

    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(64);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);
  });

  it('auto-detects a scrollable main element when overflow-y is auto and content overflows', () => {
    const mockWin = createMockWindow(0, 800);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const doc = TestBed.inject(DOCUMENT);
    const mainEl = trackElement(doc.createElement('main'));
    mainEl.style.overflowY = 'auto';
    Object.defineProperty(mainEl, 'scrollHeight', { value: 1600, configurable: true });
    Object.defineProperty(mainEl, 'clientHeight', { value: 700, configurable: true });
    doc.body.appendChild(mainEl);

    const service = TestBed.inject(ScrollSpyService);

    mainEl.scrollTop = 48;
    mainEl.dispatchEvent(new Event('scroll'));

    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(48);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);
  });

  it('supports CSS selector and resolver function container options via config', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideScrollSpyConfig({ container: '#custom-main-scroll' })
      ]
    });

    const doc = TestBed.inject(DOCUMENT);
    const target = trackElement(doc.createElement('section'));
    target.id = 'custom-main-scroll';
    doc.body.appendChild(target);

    const service = TestBed.inject(ScrollSpyService);
    target.scrollTop = 32;
    target.dispatchEvent(new Event('scroll'));

    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(32);

    TestBed.resetTestingModule();

    const resolverTarget = trackElement(doc.createElement('div'));
    doc.body.appendChild(resolverTarget);

    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideScrollSpyConfig({ container: () => resolverTarget })
      ]
    });

    const serviceWithFn = TestBed.inject(ScrollSpyService);
    resolverTarget.scrollTop = 28;
    resolverTarget.dispatchEvent(new Event('scroll'));

    expect(serviceWithFn.isScrolled()).toBe(true);
    expect(serviceWithFn.scrollY()).toBe(28);
  });

  it('allows runtime setContainer override and restores auto-detection when cleared with null', () => {
    const mockWin = createMockWindow(0);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const doc = TestBed.inject(DOCUMENT);
    const service = TestBed.inject(ScrollSpyService);

    const customEl = trackElement(doc.createElement('div'));
    doc.body.appendChild(customEl);
    service.setContainer(customEl);

    customEl.scrollTop = 80;
    customEl.dispatchEvent(new Event('scroll'));
    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(80);

    service.setContainer(null);
    expect(service.isScrolled()).toBe(false);
    expect(service.scrollY()).toBe(0);

    mockWin.setScrollY(45);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(45);
  });

  it('disables tracking and cleans up document classes on setEnabled(false), and resumes on setEnabled(true)', () => {
    const mockWin = createMockWindow(50);
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: mockWin.windowMock }]
    });

    const service = TestBed.inject(ScrollSpyService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.isScrolled()).toBe(true);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);

    service.setEnabled(false);
    expect(service.enabled()).toBe(false);
    expect(service.isScrolled()).toBe(false);
    expect(service.scrollY()).toBe(0);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(false);

    mockWin.setScrollY(120);
    mockWin.dispatchScroll();
    expect(service.isScrolled()).toBe(false);

    service.setEnabled(true);
    expect(service.enabled()).toBe(true);
    expect(service.isScrolled()).toBe(true);
    expect(service.scrollY()).toBe(120);
    expect(doc.documentElement.classList.contains('app-scrolled')).toBe(true);
  });

  it('is SSR-safe on server platform and refreshes scroll state on router NavigationEnd in browser', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: WINDOW, useValue: null }
      ]
    });

    const serverService = TestBed.inject(ScrollSpyService);
    const serverDoc = TestBed.inject(DOCUMENT);
    serverService.refresh();
    expect(serverService.isScrolled()).toBe(false);
    expect(serverDoc.documentElement.classList.contains('app-scrolled')).toBe(false);

    TestBed.resetTestingModule();

    const mockWin = createMockWindow(80);
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideRouter([
          { path: '', component: ScrollSpyTestDummyComponent },
          { path: 'about', component: ScrollSpyTestDummyComponent }
        ])
      ]
    });

    const browserService = TestBed.inject(ScrollSpyService);
    const router = TestBed.inject(Router);
    expect(browserService.isScrolled()).toBe(true);

    mockWin.setScrollY(0);
    await router.navigateByUrl('/about');
    expect(browserService.isScrolled()).toBe(false);
    expect(browserService.scrollY()).toBe(0);
  });

  it('tracks isAtBottom and optional atBottomClass while ignoring negative/overscroll bounce frames', () => {
    const mockWin = createMockWindow(0, 800);
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWin.windowMock },
        provideScrollSpyConfig({ atBottomClass: 'is-bottom' })
      ]
    });

    const doc = TestBed.inject(DOCUMENT);
    const container = trackElement(doc.createElement('div'));
    container.setAttribute(DEFAULT_SCROLL_SPY_CONTAINER_ATTR, '');
    Object.defineProperty(container, 'scrollHeight', { value: 1200, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 600, configurable: true });
    doc.body.appendChild(container);

    const service = TestBed.inject(ScrollSpyService);

    container.scrollTop = 100;
    container.dispatchEvent(new Event('scroll'));
    expect(service.scrollY()).toBe(100);
    expect(service.isAtBottom()).toBe(false);
    expect(doc.documentElement.classList.contains('is-bottom')).toBe(false);

    // Negative rubber-band overscroll is ignored
    container.scrollTop = -20;
    container.dispatchEvent(new Event('scroll'));
    expect(service.scrollY()).toBe(100);

    // Reaching bottom toggles isAtBottom and atBottomClass
    container.scrollTop = 600;
    container.dispatchEvent(new Event('scroll'));
    expect(service.isAtBottom()).toBe(true);
    expect(doc.documentElement.classList.contains('is-bottom')).toBe(true);

    // Past-bottom rubber-band overscroll is ignored
    container.scrollTop = 650;
    container.dispatchEvent(new Event('scroll'));
    expect(service.scrollY()).toBe(600);
    expect(service.isAtBottom()).toBe(true);
  });
});
