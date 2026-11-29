# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately, either:

- on GitHub: **Security → Report a vulnerability** in
  [noderings/backstage-plugins](https://github.com/noderings/backstage-plugins/security/advisories/new), or
- by email to **partners@noderings.com**,

with a description, steps to reproduce and the package versions.

What happens next:

1. We acknowledge your report within **3 working days**.
2. We confirm the problem and tell you our assessment and planned fix within **10 working days**.
3. We fix it and release a new version, normally within **90 days** of your report, sooner for
   serious issues. We keep you updated along the way.
4. We publish a GitHub security advisory with the release and credit you, unless you ask us not
   to. Please keep the details private until then (coordinated disclosure).

## Supported versions

Security fixes are made for the latest minor release.

## How the plugins handle credentials

- The NodeRings token is read from backend config (`noderings.token`, marked
  `@visibility secret`) and never sent to the browser. The frontend plugin talks only to the
  backend plugin, with the user's Backstage token.
- Every data route needs a signed-in user, an `entityRef` the user can read in the catalog, and
  a Backstage permission. Virtual machines are only served when they match the entity's tag or
  id list.
- Start, stop and restart (`noderings.allowPowerActions`) and the `noderings:vm:delete` action
  (`noderings.scaffolder.allowDelete`) are off by default. Delete only works on servers that
  carry a `backstage-` tag.
- Logs never contain tokens or request and response bodies.

Use a NodeRings service account with only the permissions the plugins need.
