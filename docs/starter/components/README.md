# Starter Components Documentation (`docs/starter/components/`)

This directory contains the **single source of truth** documentation, architecture blueprints, unit test specifications, and deterministic AI code-generation prompts for documented reusable starter UI components under `src/app/shared/components/`.

## Component Index

| Component                   | Source Folder                                                           | Docs Folder                                     | Purpose                                                                                                                                                                                                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SettingsDialogComponent** | [settings-dialog/](../../../src/app/shared/components/settings-dialog/) | [settings-dialog/](./settings-dialog/README.md) | Unified Material 3 Settings dialog for Color Mode, Text Size, adaptive Language selection (pill toggles `<= 2` or reusable `LanguageSwitcherComponent` `> 2`), Analytics Cookie toggle switch, external/internal policy links, and section scroll/focus/highlight via `MAT_DIALOG_DATA` or `focusSection()` |

## Per-Component Folder Structure

Each documented component folder under `docs/starter/components/<component-name>/` follows the same three-file standard as `docs/starter/services/`:

```text
docs/starter/components/<component-name>/
├── README.md       # Requirements, architecture, dependencies, public API, i18n keys, and usage examples
├── test-spec.md    # Unit & accessibility test specification (fixtures, Given/When/Then test matrix)
└── ai-prompt.md    # Deterministic AI code-generation prompt to reproduce the component ~100% identically from scratch
```

## Code ↔ Docs Synchronization Policy (Mandatory)

> [!IMPORTANT]
> **Derived Projects (Upstream-First)**: Starter shared components listed in `starter-sync.config.json` and their docs (`docs/starter/components/`) are starter-owned. Make modifications in `angular-starter` first, commit there, and sync downstream with `npm run sync:starter`.

Keep `src/app/shared/components/<component-name>/`, `docs/starter/components/<component-name>/{README,test-spec,ai-prompt}.md`, and the Component Index table above synchronized in the same change/commit per [AGENTS.starter.md](../AGENTS.starter.md) and [.agents/skills/doc-code-sync/SKILL.md](../../../.agents/skills/doc-code-sync/SKILL.md) (verified by `npm run verify:docs-sync`).
