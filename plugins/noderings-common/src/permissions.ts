import { createPermission } from '@backstage/plugin-permission-common';

/**
 * Read the NodeRings virtual machines (and their snapshots) of an entity.
 *
 * @public
 */
export const nodeRingsVirtualMachineReadPermission = createPermission({
  name: 'noderings.virtualMachine.read',
  attributes: { action: 'read' },
});

/**
 * Start, stop or restart a NodeRings virtual machine of an entity.
 *
 * @public
 */
export const nodeRingsVirtualMachinePowerPermission = createPermission({
  name: 'noderings.virtualMachine.power',
  attributes: { action: 'update' },
});

/**
 * Read the records of the NodeRings DNS zone of an entity.
 *
 * @public
 */
export const nodeRingsDnsReadPermission = createPermission({
  name: 'noderings.dns.read',
  attributes: { action: 'read' },
});

/**
 * Every permission of the NodeRings plugins.
 *
 * @public
 */
export const nodeRingsPermissions = [
  nodeRingsVirtualMachineReadPermission,
  nodeRingsVirtualMachinePowerPermission,
  nodeRingsDnsReadPermission,
];
