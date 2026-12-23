# Agent instructions

NodeRings plugins for Backstage: a frontend plugin, a backend plugin, a scaffolder module
and a shared types package (`plugins/*`), plus a dev app (`packages/app`, `packages/backend`).
Yarn 4 workspaces, built and linted with the Backstage CLI.

## Commands

Use Node.js 24 (or 26) and Yarn 4 (`corepack enable`), then `yarn install`.

| Task                                                                      | Command                                                                      |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Full check (tsc, ESLint, Prettier, package metadata, tests with coverage) | `yarn check`                                                                 |
| Lint everything / only packages changed since `origin/main`               | `yarn lint:all` / `yarn lint`                                                |
| Lint one file                                                             | `yarn eslint --max-warnings 0 plugins/noderings/src/plugin.tsx`              |
| Type check                                                                | `yarn tsc`                                                                   |
| Auto-fix lint, format                                                     | `yarn backstage-cli repo lint --fix`, `yarn prettier --write .`              |
| One package's tests                                                       | `yarn workspace @noderings/backstage-plugin-noderings test --watchAll=false` |
| Enable the pre-push hook                                                  | `yarn hooks`                                                                 |

Run `yarn check` before you finish; it must pass and changes no files. CI runs the same
scripts, then `yarn build:all` and publint on the packed packages.

## Generated code

None is committed. `dist/`, `dist-types/` and `coverage/` are build output.
`CHANGELOG.md` files and `.release-please-manifest.json` are written by release-please.
`yarn fix:check` fails when package metadata is stale; `yarn backstage-cli repo fix --publish`
rewrites it.

## Rules

- Never silence a check (nolint, eslint-disable, noqa, type: ignore, `as any`,
  rubocop:disable) to get green. Fix the cause. A suppression needs the specific rule
  name and a reason, for example
  `// eslint-disable-next-line @backstage/no-undeclared-imports -- provided by the app`.
- Every NodeRings call goes through the `noderings` SDK. Responses to the browser are the
  trimmed types in `plugins/noderings-common/src/types.ts`, never raw SDK objects.
- Test coverage must stay at 80 % or more. Conventional Commits; see `CONTRIBUTING.md`.
