import {
  backstageTagForEntity,
  hasNodeRingsVirtualMachines,
  readNodeRingsAnnotations,
} from './annotations';
import { vmStatusLabel } from './types';
import { nodeRingsPermissions } from './permissions';

describe('annotations', () => {
  it('reads tag, ids and zone', () => {
    expect(
      readNodeRingsAnnotations({
        metadata: {
          annotations: {
            'noderings.com/vm-tag': ' web ',
            'noderings.com/vm-ids': 'a, b,,c ',
            'noderings.com/dns-zone-id': 'z1',
          },
        },
      }),
    ).toEqual({ vmTag: 'web', vmIds: ['a', 'b', 'c'], dnsZoneId: 'z1' });
  });

  it('handles missing annotations', () => {
    expect(readNodeRingsAnnotations({ metadata: {} })).toEqual({
      vmTag: undefined,
      vmIds: [],
      dnsZoneId: undefined,
    });
    expect(hasNodeRingsVirtualMachines({ metadata: {} })).toBe(false);
    expect(
      hasNodeRingsVirtualMachines({
        metadata: { annotations: { 'noderings.com/vm-ids': 'x' } },
      }),
    ).toBe(true);
  });

  it('builds the backstage tag', () => {
    expect(
      backstageTagForEntity({
        kind: 'Component',
        namespace: 'default',
        name: 'My_Service',
      }),
    ).toBe('backstage-default-component-my-service');
    expect(backstageTagForEntity({ kind: 'Resource', name: 'x' })).toBe(
      'backstage-default-resource-x',
    );
    const long = backstageTagForEntity({
      kind: 'component',
      name: `${'a'.repeat(52)}-${'b'.repeat(20)}`,
    });
    expect(long.length).toBeLessThanOrEqual(63);
    expect(long.endsWith('-')).toBe(false);
  });

  it('labels statuses', () => {
    expect(vmStatusLabel('OPERATION_STATUS_STARTED')).toBe('Running');
    expect(vmStatusLabel('OPERATION_STATUS_SUSPENDED')).toBe('suspended');
    expect(vmStatusLabel('')).toBe('unknown');
  });

  it('exports three permissions', () => {
    expect(nodeRingsPermissions.map(p => p.name)).toEqual([
      'noderings.virtualMachine.read',
      'noderings.virtualMachine.power',
      'noderings.dns.read',
    ]);
  });
});
