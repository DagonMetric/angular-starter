# Release & Deployment Guide (`release-guide.md`)

Operational guide for cutting versioned releases, keeping `appVersion` synchronized across the codebase, and triggering automated GitHub Release + Firebase deployments.

## 1. Release Pipeline Overview

1. Run the release script (`scripts/release.mjs`) via `npm run release*` from a clean `main` branch.
2. The script updates version strings across:
   - `package.json` (`version`)
   - `package-lock.json` (`version` and `packages[""].version`)
   - `src/environments/environment.base.ts` (`appVersion` and UTC `releaseDate`, rendered on the About page)
   - `docs/project/team-context/status.md` (`Current Version / Baseline` and `Last Updated`)
3. The script runs verification (`verify:docs-sync`, `lint`, `prettier:check`, `test:scripts`, `test`), commits `chore(release): v<version>`, creates annotated tag `v<version>`, and pushes the branch and tag to `origin`.
4. Pushing a `v*` tag triggers `.github/workflows/release.yml`, which:
   - Checks out full git history (`fetch-depth: 0`) and re-verifies docs-sync, lint, formatting, script tests (`test:scripts`), unit tests, and production SSR build
   - Generates structured release notes via `scripts/generate-release-notes.mjs` (custom highlights from the annotated tag message or an automatic summary, breaking changes, categorized Conventional Commits since the previous tag, and the `Full Changelog` compare link)
   - Creates the GitHub Release from the generated `release-notes.md` (automatically marked as prerelease if the tag contains `-`, e.g. `v0.3.0-rc.1`)
   - Calls `.github/workflows/deploy-firebase-hosting.yml` (`build_mode: static`, `skip_checks: true`) when Actions variable `DEPLOY_FIREBASE_HOSTING` is `true` or `1`, and `.github/workflows/deploy-firebase-apphosting.yml` (`skip_checks: true`) when `DEPLOY_FIREBASE_APP_HOSTING` is `true` or `1` (in parallel)

## 2. Prerequisites (One-Time CI/CD Setup)

Configure the following in GitHub **Settings → Secrets and variables → Actions**:

| Name                             | Type               | Purpose                                                                                    |
| -------------------------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| `DEPLOY_FIREBASE_HOSTING`        | Variable           | Set to `true` or `1` to enable Firebase Hosting deploy on `v*` tag releases                |
| `FIREBASE_HOSTING_BUILD_MODE`    | Variable           | Optional Hosting build mode on releases: `static` (default, SSG) or `spa` (Pure SPA)       |
| `DEPLOY_FIREBASE_APP_HOSTING`    | Variable           | Set to `true` or `1` to enable Firebase App Hosting deploy on `v*` tag releases            |
| `FIREBASE_SERVICE_ACCOUNT`       | Secret             | Google Cloud Service Account JSON key for Firebase CLI / deploy actions                    |
| `FIREBASE_PROJECT_ID`            | Secret             | Target Firebase Project ID                                                                 |
| `FIREBASE_APPHOSTING_BACKEND_ID` | Variable or Secret | Pre-created Firebase App Hosting backend ID (e.g., `angular-starter` in `asia-southeast1`) |

Required IAM roles on the Service Account:

- **Firebase Hosting Admin** (`roles/firebasehosting.admin`) — Classic Firebase Hosting static deploys
- **Firebase App Hosting Developer** (`roles/firebaseapphosting.developer`) — App Hosting build & rollout deploys
- **Storage Admin** (`roles/storage.admin`) — reading/creating the App Hosting source bucket and uploading source archives
- **Service Account User** (`roles/iam.serviceAccountUser`) — acting as the App Hosting compute service account during builds
- **Developer Connect Token Accessor** (`roles/developerconnect.tokenAccessor`) — reading linked GitHub repository metadata (when backend is GitHub-connected)

## 3. Recommended Release Commands (`scripts/release.mjs`)

Always prefer the release script over manual edits so `package.json`, `package-lock.json`, `appVersion`, and status docs never drift:

```bash
# 1. Preview version bump and files without making any changes
npm run release -- patch --dry-run

# 2. Cut a patch, minor, or major release (bump -> verify -> commit -> tag -> push)
npm run release:patch
npm run release:minor
npm run release:major

# 3. Cut a release with custom highlights embedded in the annotated tag
npm run release:minor -- --notes "- Added automated release notes\n- Hardened SSR allowedHosts"
npm run release -- 0.3.0 --notes-file release-highlights.md --dry-run

# 4. Preview generated release notes locally for any tag or HEAD
npm run release:notes -- --tag v0.6.0

# 5. Cut an explicit version or prerelease locally without pushing yet
npm run release -- 0.3.0-rc.1 --no-push
```

### CLI Options

| Flag                  | Behavior                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `--notes <text>`      | Embeds custom release highlights in the annotated tag message (rendered under `## Highlights` in CI)   |
| `--notes-file <path>` | Reads custom release highlights markdown from a file and embeds it in the annotated tag message        |
| `--dry-run`           | Prints target version, files to update, commit, tag, and push plan without modifying disk              |
| `--no-push`           | Creates the release commit and annotated tag locally without pushing to `origin`                       |
| `--skip-verify`       | Skips local `verify:docs-sync`, `lint`, `prettier:check`, `test:scripts`, and `test` before committing |
| `--allow-branch`      | Allows cutting a release from a branch other than `main`                                               |
| `-h`, `--help`        | Displays CLI usage and examples                                                                        |

> [!NOTE]
> `npm run verify:docs-sync` automatically fails if `src/environments/environment.base.ts` (`appVersion`) does not match `package.json` (`version`) or if `releaseDate` is not a valid UTC ISO-8601 timestamp.

## 4. Manual Release Instructions (Fallback)

If you ever need to perform a release manually without `scripts/release.mjs`:

1. **Ensure a clean `main` branch**:

   ```bash
   git checkout main
   git pull origin main
   git status --short
   ```

2. **Update version strings** (replace `<x.y.z>` with the new semver, e.g. `0.2.4`):
   - `package.json` → `"version": "<x.y.z>"`
   - `package-lock.json` → top-level `"version"` and `packages[""].version`
   - `src/environments/environment.base.ts` → `appVersion: '<x.y.z>'` and `releaseDate: '<YYYY-MM-DDTHH:MM:SSZ>'`
   - `docs/project/team-context/status.md` → `Current Version / Baseline` (`v<x.y.z>`) and `Last Updated`

3. **Run full verification**:

   ```bash
   npm run verify:docs-sync
   npm run lint
   npm run prettier:check
   npm run test:scripts
   npm test
   ```

4. **Commit, tag, and push**:

   ```bash
   git add package.json package-lock.json src/environments/environment.base.ts docs/project/team-context/status.md
   git commit -m "chore(release): v<x.y.z>"
   git tag -a v<x.y.z> -m "Release v<x.y.z>"
   git push origin main
   git push origin v<x.y.z>
   ```

## 5. Manual Deploy & Rollback Tips

- **Re-deploy without a new version tag**: Open GitHub **Actions** and trigger **Deploy to Firebase Hosting** (`deploy-firebase-hosting.yml`) or **Deploy to Firebase App Hosting** (`deploy-firebase-apphosting.yml`) via **Run workflow** (`workflow_dispatch`).
- **Undo a local release before pushing** (when using `--no-push`):

  ```bash
  git tag -d v<x.y.z>
  git reset --hard HEAD~1
  ```
