# @noderings/backstage-plugin-noderings

Backstage frontend plugin for [NodeRings](https://noderings.com). Shows the NodeRings virtual
machines (Compute Instances) of a catalog entity on its page:

- entity card **NodeRings servers**: hostname, status, location, provider, IPv4, tags, counts by
  status, refresh;
- entity tab **NodeRings** (`/noderings`): plan, vCPU and RAM, IPv4 and IPv6, created date,
  snapshots (expand a row), the records of the entity's DNS zone, and start/stop/restart buttons
  with a confirmation dialog when the backend allows them and the user has the
  `noderings.virtualMachine.power` permission.

![NodeRings tab](https://raw.githubusercontent.com/noderings/backstage-plugins/main/docs/screenshots/entity-tab.png)

**This plugin requires the backend plugin
[`@noderings/backstage-plugin-noderings-backend`](https://www.npmjs.com/package/@noderings/backstage-plugin-noderings-backend).**
The browser never calls the NodeRings API; the backend holds the token.

Full guide: <https://docs.noderings.com/docs/client-guides/backstage>

## Install

New frontend system, Backstage 1.57 or later:

```bash
yarn --cwd packages/app add @noderings/backstage-plugin-noderings
```

With feature discovery (`app.packages: all` in `app-config.yaml`) that is all. Otherwise add it
to your app:

```ts
import nodeRingsPlugin from '@noderings/backstage-plugin-noderings';

export default createApp({ features: [nodeRingsPlugin /* , ... */] });
```

Then install and configure the backend plugin (see its README), and annotate entities:

```yaml
metadata:
  annotations:
    noderings.com/vm-tag: shop-web # every server with this NodeRings tag
    # noderings.com/vm-ids: <id>,<id>   # or explicit server ids
    # noderings.com/dns-zone-id: <id>   # optional: show this DNS zone's records
```

The card and the tab only show on entities with `noderings.com/vm-tag` or
`noderings.com/vm-ids`.

## Extensions

| Extension id                                | Kind        | Notes                                                        |
| ------------------------------------------- | ----------- | ------------------------------------------------------------ |
| `api:noderings`                             | API         | `nodeRingsApiRef`, calls `/api/noderings` through `fetchApi` |
| `entity-card:noderings/virtual-machines`    | Entity card | filter: the annotations above                                |
| `entity-content:noderings/virtual-machines` | Entity tab  | path `noderings`, title `NodeRings`                          |

Disable or configure them under `app.extensions`, for example:

```yaml
app:
  extensions:
    - entity-card:noderings/virtual-machines:
        config:
          type: content
```

## Exports

For apps that compose their own pages: `VirtualMachinesCard`, `VirtualMachinesContent`,
`StatusChip`, `SnapshotsTable`, `DnsRecordsTable`, `PowerButton`, `nodeRingsApiRef`,
`NodeRingsClient` and `nodeRingsEntityFilter`. The legacy frontend system is not supported in
v0.1.

## Development

```bash
yarn start   # in this directory: a dev app with mock data at /noderings/card and /noderings/content
```

License: Apache-2.0. Source: <https://github.com/noderings/backstage-plugins>.
