import yaml from 'yaml';
import { createNodeRingsVmDeleteAction } from './deleteVm';
import { baseConfig, ctxWith } from '../__testUtils__/context';
import { examples } from './deleteVm.examples';

function fakeClient(vm: any) {
  return {
    virtualMachine: {
      getVirtualMachine: jest.fn(async () => vm),
      deleteVirtualMachine: jest.fn(async () => ({ success: true })),
    },
  };
}

const action = (client: any) =>
  createNodeRingsVmDeleteAction({
    config: baseConfig,
    clientFactory: () => client,
  });

const vm = {
  id: 'vm-1',
  hostname: 'web-1',
  tags: ['backstage-default-resource-web-1'],
};

describe('noderings:vm:delete', () => {
  it('deletes a Backstage-tagged VM after hostname confirmation', async () => {
    const client = fakeClient(vm);
    const ctx = ctxWith({ vmId: 'vm-1', confirmHostname: 'web-1' });
    await action(client).handler(ctx);
    expect(client.virtualMachine.deleteVirtualMachine).toHaveBeenCalledWith(
      'vm-1',
    );
    expect(ctx.output).toHaveBeenCalledWith('deleted', true);
  });

  it('does not delete twice on retry', async () => {
    const client = fakeClient(vm);
    const store = new Map();
    await action(client).handler(
      ctxWith({ vmId: 'vm-1', confirmHostname: 'web-1' }, store),
    );
    await action(client).handler(
      ctxWith({ vmId: 'vm-1', confirmHostname: 'web-1' }, store),
    );
    expect(client.virtualMachine.deleteVirtualMachine).toHaveBeenCalledTimes(1);
  });

  it('refuses on hostname mismatch', async () => {
    const client = fakeClient(vm);
    await expect(
      action(client).handler(
        ctxWith({ vmId: 'vm-1', confirmHostname: 'web-2' }),
      ),
    ).rejects.toThrow(/does not match/);
    expect(client.virtualMachine.deleteVirtualMachine).not.toHaveBeenCalled();
  });

  it('refuses VMs without a backstage- tag', async () => {
    const client = fakeClient({ ...vm, tags: ['prod'] });
    await expect(
      action(client).handler(
        ctxWith({ vmId: 'vm-1', confirmHostname: 'web-1' }),
      ),
    ).rejects.toThrow(/only servers created by Backstage/);
    expect(client.virtualMachine.deleteVirtualMachine).not.toHaveBeenCalled();
  });

  it('dry run checks only', async () => {
    const client = fakeClient(vm);
    const ctx = ctxWith({ vmId: 'vm-1', confirmHostname: 'web-1' }, new Map(), {
      isDryRun: true,
    });
    await action(client).handler(ctx);
    expect(client.virtualMachine.deleteVirtualMachine).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('deleted', false);
  });

  it('describes the consequences and has examples that parse', () => {
    expect(action(fakeClient(vm)).description).toMatch(/Permanently/);
    expect(action(fakeClient(vm)).description).toMatch(/snapshots and backups/);
    for (const e of examples)
      expect(yaml.parse(e.example).steps[0].action).toBe('noderings:vm:delete');
  });
});
