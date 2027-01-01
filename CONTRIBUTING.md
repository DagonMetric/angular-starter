# Contributing to Angular Starter

Thank you for your interest in contributing to `angular-starter`!

## Getting Started

1. Fork the repository and clone your fork locally.
2. Install dependencies (Node.js `>= 22.22.3` recommended):

   ```bash
   npm ci
   ```

3. Create a feature or fix branch from `main`:

   ```bash
   git checkout -b fix/short-description
   ```

## Development Guidelines

- Follow the repository architecture and engineering conventions in [AGENTS.md](./AGENTS.md) and [docs/starter/AGENTS.starter.md](./docs/starter/AGENTS.starter.md).
- Keep reusable layers (`src/app/core/`, `src/app/shared/`, `src/app/layouts/`, `src/app/styles/`, `src/server/`) strictly brand-agnostic and SSR-safe.
- Keep documentation (`docs/**`, `README.md`) synchronized with code changes.
- Use Angular [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<optional-scope>): <imperative lowercase summary>` (e.g., `feat(starter-layout): ...`, `fix(seo): ...`, `docs: ...`).

## Verification Before Opening a Pull Request

Run the local quality checks before submitting your PR:

```bash
npm run verify:docs-sync
npm run lint
npm run prettier:check
npm test
npm run test:scripts
```

For changes affecting builds, SSR, or prerendered routes, also verify production builds:

```bash
npm run build
npm run build:static
```

## License

By contributing to this repository, you agree that your contributions will be licensed under the [Apache License 2.0](./LICENSE).
