// Live tests against the real NodeRings API. They run only when NODERINGS_TOKEN is set
// and only read: list virtual machines, snapshots and the organization.
import { mockServices } from '@backstage/backend-test-utils';
import { NodeRings } from 'noderings';
import { DefaultNodeRingsService } from './service/NodeRingsService';
import { memoryCache } from './__fixtures__/fakeApi';

const token = process.env.NODERINGS_TOKEN;
const live = token ? describe : describe.skip;

live('live NodeRings API (read-only)', () => {
  jest.setTimeout(60_000);
  const svc = new DefaultNodeRingsService({
    config: {
      token,
      organizationId: process.env.NODERINGS_ORGANIZATION_ID,
      cacheTtlSeconds: 60,
      allowPowerActions: false,
    },
    logger: mockServices.logger.mock(),
    cache: memoryCache(),
  });

  it('is healthy', async () => {
    expect(await svc.health()).toMatchObject({ ok: true });
  });

  it('lists virtual machines by id and their snapshots', async () => {
    const client = new NodeRings({ token });
    const first = await client.virtualMachine.listVirtualMachines({
      pageSize: 1,
    });
    const vm = first.virtualMachines?.[0];
    if (!vm?.id) return; // empty organization
    const items = await svc.listVirtualMachines({ vmIds: [vm.id] });
    const alive = vm.operationStatus !== 'OPERATION_STATUS_DELETED';
    expect(items.map(v => v.id)).toEqual(alive ? [vm.id] : []);
    expect(Array.isArray(await svc.listSnapshots(vm.id))).toBe(true);
  });
});
