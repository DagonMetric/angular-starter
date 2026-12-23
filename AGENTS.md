You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## Project Context

<!-- Project-specific context lives here. Shared engineering rules live in docs/starter/AGENTS.starter.md so derived projects never need to merge AGENTS.md manually. -->

- **Overview & Stack**: See `README.md`, `package.json`, and `angular.json` for the project name, dependencies, scripts, and SSR/prerendering setup.
- **Role**: Upstream white-label Angular SSR starter/template repository (`angular-starter`) — design all shared infrastructure so derived projects can sync it cleanly via `starter-sync.config.json` and `npm run sync:starter`.
- **Assets**: Place source media/brand assets in `media-files/` and served static assets in `public/`.
- **Documentation Split**: Keep project-specific docs under `docs/project/` (`prd.md`, `decisions/`, `team-context/`, `handoffs/`) and reusable starter docs under `docs/starter/`.

## Shared Starter Engineering Rules

Follow all reusable architecture, Angular, TypeScript, SSR, accessibility, upstream-first sync, team workflow, release, and verification rules in [docs/starter/AGENTS.starter.md](./docs/starter/AGENTS.starter.md).
