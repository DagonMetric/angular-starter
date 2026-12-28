## Summary

<!-- Briefly describe what this PR changes and why. -->

## Type of Change

- [ ] Feature (`feat`)
- [ ] Bug fix (`fix`)
- [ ] Refactor / Performance (`refactor`, `perf`)
- [ ] Documentation (`docs`)
- [ ] CI / Build / Maintenance (`ci`, `build`, `chore`, `test`)
- [ ] Breaking change (describe migration impact below)

## Related Context & Decisions

- **Issue / Ticket**: <!-- e.g., Closes #123 or N/A -->
- **ADR(s)**: <!-- e.g., docs/project/decisions/ADR-0001-topic.md or N/A -->
- **Session Handoff**: <!-- e.g., docs/project/handoffs/YYYY-MM-DD-topic.md or N/A -->

## Screenshots / Visual Verification _(Optional — UI changes)_

<!-- Attach before/after screenshots or recordings (Desktop/Mobile, Light/Dark) when modifying UI or layout. -->

## Distilled AI / Design Notes _(Optional)_

<!-- Summarize key trade-offs, rejected alternatives, or edge cases in 2–5 bullets so teammates can follow the reasoning without reading raw chat logs. -->

-

## Verification & Checklist

### Docs & Architecture

- [ ] Updated `docs/project/team-context/status.md` (if task status, blockers, or next steps changed)
- [ ] Added or updated an ADR in `docs/project/decisions/` (if architecture, schema, API, or security decisions changed)
- [ ] Synced affected docs (`docs/project/prd.md`, `docs/starter/`, `README.md`) if contracts or behavior changed
- [ ] Kept starter-owned files synced upstream (derived projects: zero unintended local edits outside `starter-sync.config.json`, and zero local workarounds/wrappers in `hybridReview` or `scripts/<slug>/` for starter-owned layers)

### Quality, SSR & Accessibility

- [ ] Ran `npm run verify:docs-sync` (includes `starter-sync.lock.json` drift check)
- [ ] Ran `npm run lint` and `npm run prettier:check`
- [ ] Ran relevant tests (`npm test`, `npm run test:scripts`, or targeted specs)
- [ ] Verified SSR / prerendering, zero-CLS / zero-flicker, and WCAG AA accessibility (`npm run build` / `npm run e2e` when UI, routing, or SSR changed)
