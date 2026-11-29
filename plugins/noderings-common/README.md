# @noderings/backstage-plugin-noderings-common

Shared by the NodeRings Backstage plugins:

- annotation keys: `NODERINGS_VM_TAG_ANNOTATION` (`noderings.com/vm-tag`),
  `NODERINGS_VM_IDS_ANNOTATION` (`noderings.com/vm-ids`), `NODERINGS_DNS_ZONE_ID_ANNOTATION`
  (`noderings.com/dns-zone-id`), plus `readNodeRingsAnnotations` and `backstageTagForEntity`;
- permissions: `nodeRingsVirtualMachineReadPermission` (`noderings.virtualMachine.read`),
  `nodeRingsVirtualMachinePowerPermission` (`noderings.virtualMachine.power`),
  `nodeRingsDnsReadPermission` (`noderings.dns.read`);
- the response types of the backend routes.

```bash
yarn add @noderings/backstage-plugin-noderings-common
```

Use it in a permission policy, or to build your own UI on the backend routes. See the
[repository README](https://github.com/noderings/backstage-plugins#readme).

Full guide: <https://docs.noderings.com/docs/client-guides/backstage>

License: Apache-2.0.
