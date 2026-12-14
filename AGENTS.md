You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## Project Context

- **Repository**: Angular Untitled Project (`angular-untitled-project`) — an Angular v22+ SSR/Prerendered public website.
- **Stack**: Angular `^22.3`, `@angular/ssr` (`outputMode: "server"`, `RenderMode.Prerender` in `src/app/app.routes.server.ts`, Express server in `src/server.ts`), TypeScript, SCSS (`src/app/styles` configured in `stylePreprocessorOptions.includePaths`), Vitest, ESLint, and Prettier.
- **Assets**: Place source media/brand assets in `media-files/` and served static assets in `public/`.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## ESLint, Naming & Formatting Conventions

- Component class names must end with `Page` (for routed page components) or `Component` (for reusable components) per `eslint.config.js`.
- Use `app-` kebab-case element selectors for components and `app` camelCase attribute selectors for directives.
- Do NOT prefix TypeScript interfaces with `I`; use inline `type` imports (`consistent-type-imports`) and follow `sort-imports` (`ignoreDeclarationSort: true`).
- Do NOT use `console.*` (`no-console`) or CommonJS globals (`__filename`, `__dirname`, `require`, `module`, `exports`).
- Format code according to `prettier.config.js` (`printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`).

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## SSR, Prerendering & SEO

- Keep all components and services SSR-safe: never access `window`, `document`, `localStorage`, or DOM APIs directly during server rendering; guard browser-only code with `isPlatformBrowser`, `afterNextRender`, or Angular's `DOCUMENT` token.
- Register static routes for prerendering in `src/app/app.routes.server.ts`.
- Ensure every routed page sets an accurate `<title>` and SEO meta description, uses semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`), maintains a single `<h1>` and logical heading hierarchy (`h1` -> `h2` -> `h3`), and supports clean print styling.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services & Reusability (White-Label Architecture)

- Design services around a single responsibility
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection
- **Zero Hardcoded Company / Brand Values**: Never hardcode company names, logo paths/dimensions, illustration/OG image paths, external website URLs, contact emails, or company-specific `localStorage` prefixes inside reusable services or components.
- **Service-Owned Models**: Keep each reusable service's domain types and option interfaces co-located with that service (or in a dedicated model file per concern rather than mixing unrelated service models into a single shared file.

## Verification Before Completion

- Before concluding any code or config change, run and verify:
  - `npm run lint`
