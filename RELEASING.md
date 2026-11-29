# Releasing the NodeRings Backstage plugins

How a release gets from this repository to npm. Part 1 is done once; part 2 is every release.

All four packages share one version and are published together, in this order:

1. `@noderings/backstage-plugin-noderings-common`
2. `@noderings/backstage-plugin-noderings-backend`
3. `@noderings/backstage-plugin-scaffolder-backend-module-noderings`
4. `@noderings/backstage-plugin-noderings`

Publishing uses **npm trusted publishing**: [`release.yml`](.github/workflows/release.yml) proves
to npm that it runs in this repository, npm accepts the upload without a stored token, and every
version gets a signed **provenance** statement. npm only lets you add a trusted publisher to a
package that exists, so the very first release (0.1.0) uses a short-lived token once.

## Part 1: one-time setup

Steps 1 to 4 need an owner of the `noderings` GitHub organization; steps 5 to 7 an owner of the
`noderings` npm organization.

### 1. Repository settings

- Public repository (npm rejects provenance from private repositories), default branch `main`.
- **Rulesets → branch `main`**: require a pull request and these status checks:
  `Verify`, `Test (Node.js 24)`, `Test (Node.js 26)`, `Build`, `Dev app`; block force pushes.
- **Rulesets → tags `v*`**: restrict creations, updates and deletions (admin role and the
  release bot app in the bypass list).

### 2. The `noderings` environment

**Settings → Environments → New environment** → `noderings`:

- **Required reviewers:** yourself (each release then waits for a click).
- **Deployment branches and tags:** selected → tag rule `v*`.

The name must match the Environment field of the npm trusted publishers.

### 3. Release bot

release-please and the monthly `versions-bump` workflow use the organization's release bot
GitHub App (tags and pull requests made with `GITHUB_TOKEN` do not start other workflows):

| Kind     | Name                                              |
| -------- | ------------------------------------------------- |
| Variable | `RELEASE_BOT_APP_ID` (or `RELEASE_BOT_CLIENT_ID`) |
| Secret   | `RELEASE_BOT_PRIVATE_KEY`                         |

Install the app on this repository. Without these the workflows skip with a warning.

### 4. Live tests (optional)

| Kind     | Name                                                                              | Value                                                                      |
| -------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Secret   | `NODERINGS_TOKEN`                                                                 | Service account token for the nightly read-only tests                      |
| Variable | `NODERINGS_TEST_ZONE_ID`                                                          | DNS zone where the test may add and remove a `backstage-test-*` TXT record |
| Variable | `NODERINGS_TEST_PLAN_ID`, `NODERINGS_TEST_REGION_ID`, `NODERINGS_TEST_SSH_KEY_ID` | For the billed create/delete run (Actions → live → Run workflow → billed)  |

### 5. First release only: a short-lived npm token

1. Sign in at <https://www.npmjs.com> with an owner account of the `noderings` org (2FA on).
2. **Access Tokens → Generate New Token → Granular Access Token**: name
   `backstage-plugins first release`, shortest expiry (1 day), **Read and write** on the
   `@noderings` scope / all packages (the packages do not exist yet), no organization access,
   tick **Bypass two-factor authentication** if offered.
3. Add it as secret `NPM_TOKEN` **in the `noderings` environment** (Settings → Environments →
   noderings → Add secret).
4. Merge the release pull request `chore: release 0.1.0` (Part 2). The tag push starts
   `release.yml`, which tries trusted publishing and fails with `ENEEDAUTH` / `E404` because no
   trusted publisher exists yet. That is expected.
5. **Actions → release → Run workflow**, pick the tag `v0.1.0` (not a branch), tick
   **first_publish**, run, approve the environment. This publishes the four packages with the
   token (with provenance) and publishes the draft GitHub release.
6. Delete the `NPM_TOKEN` secret and revoke the token on npm.

Alternative: an npm org owner publishes the four tarballs from the `v0.1.0` tag by hand
(`yarn pack -o package.tgz` in each `plugins/*` directory, then `npm publish package.tgz
--access public`, in the order above). 0.1.0 then has no provenance.

### 6. Trusted publishers

For **each** of the four packages: npmjs.com → package → **Settings → Trusted Publisher →
GitHub Actions**: organization `noderings`, repository `backstage-plugins`, workflow
`release.yml`, environment `noderings`, and tick **Allow npm publish** (new trusted publishers
are stage-only by default). Then **Publishing access → Require two-factor authentication and
disallow tokens**.

Validate the setup with the next release (0.1.1) soon: an unused trusted publisher expires.

### 7. Check

Each package page on npm shows the provenance badge and links to this repository.

## Part 2: every release

1. Merge pull requests with Conventional Commit titles (`feat:`, `fix:`, `deps:` …).
2. release-please keeps a pull request `chore: release X.Y.Z` open with the changelog and the new
   version in the root `package.json` and every `plugins/*/package.json`. Review and merge it.
3. That pushes the tag `vX.Y.Z` and a draft GitHub release. The tag starts `release.yml`:
   install, type check, build, test, check every package version equals the tag, then pack and
   publish each package that is not already on npm (a rerun skips the published ones), and
   publish the GitHub release.
4. Approve the `noderings` environment when asked.

`workspace:^` ranges between the packages are turned into the real version by `yarn pack`.

## Keeping the plugins active in the Backstage plugin directory

The directory's quarterly audit marks packages not published for 365 days as inactive. The
monthly `versions-bump` workflow opens a pull request that bumps `@backstage/*` with
`backstage-cli versions:bump`; merging it (as `deps:`) leads to a release.
