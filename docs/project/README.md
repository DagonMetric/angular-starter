# Project-Specific Documentation (`docs/project/`)

This directory holds documentation owned exclusively by this project. When a derived project syncs updates from `angular-starter` via `npm run sync:starter`, everything under `docs/project/` is left untouched.

## Contents

| Document / Folder                         | Description                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| [prd.md](./prd.md)                        | Product Requirements Document (PRD), features, pages, and non-functional requirements      |
| [decisions/](./decisions/README.md)       | Architecture Decision Records (ADRs) capturing the _why_ behind architecture, DB, and APIs |
| [team-context/](./team-context/README.md) | Shared live project status (`status.md`) and milestone roadmap (`roadmap.md`)              |
| [handoffs/](./handoffs/README.md)         | Distilled cross-developer and cross-agent session handoff notes                            |

## Templates

Reusable PRD, ADR, and handoff templates live in [`docs/starter/templates/`](../starter/templates/README.md):

- New PRD: copy [`docs/starter/templates/prd-template.md`](../starter/templates/prd-template.md) into `docs/project/prd.md` (automated by `npm run init:project`).
- New ADR: copy [`docs/starter/templates/adr-template.md`](../starter/templates/adr-template.md) into `docs/project/decisions/ADR-<NNNN>-<slug>.md` and register it in [`docs/project/decisions/README.md`](./decisions/README.md).
- New Handoff: copy [`docs/starter/templates/handoff-template.md`](../starter/templates/handoff-template.md) into `docs/project/handoffs/YYYY-MM-DD-<topic>.md` and register it in [`docs/project/handoffs/README.md`](./handoffs/README.md).
