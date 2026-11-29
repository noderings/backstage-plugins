import yaml from 'yaml';
import { createNodeRingsVmCreateAction } from './createVm';
import { baseConfig, ctxWith } from '../__testUtils__/context';
import { examples } from './createVm.examples';

const input = {
  hostname: 'web-1',
  planId: 'plan-1',
  regionId: 'region-1',
  distro: 'DISTRO_UBUNTU_24_04',
  sshKeyIds: ['key-1'],
  tags: ['team-a'],
  entityRef: 'component:default/My-Service',
  waitForStart: true,
  waitTimeoutMinutes: 15,
};

function fakeClient() {
  return {
    virtualMachine: {
      createVirtualMachine: jest.fn(async (body: any) => ({
        virtualMachine: {
          id: 'vm-1',
          hostname: body.hostname,
          operationStatus: 'OPERATION_STATUS_CREATED',
        },
      })),
    },
    marketplace: {
      getMarketplacePlan: jest.fn(async () => ({
        planCode: 'SC-GC-1C-1G-20',
        organizationName: 'Example Cloud',
        regionCity: 'Ashburn',
      })),
    },
    waitForVirtualMachineStatus: jest.fn(async () => ({
      id: 'vm-1',
      hostname: 'web-1',
      operationStatus: 'OPERATION_STATUS_STARTED',
      ipv4: '203.0.113.10',
      ipv6: '2001:db8::10',
    })),
  };
}

function action(client: any, config = {}) {
  return createNodeRingsVmCreateAction({
    config: { ...baseConfig, ...config },
    clientFactory: () => client,
  });
}

describe('noderings:vm:create', () => {
  it('creates, tags, waits and outputs', async () => {
    const client = fakeClient();
    const ctx = ctxWith(input);
    await action(client).handler(ctx);
    const body = client.virtualMachine.createVirtualMachine.mock.calls[0][0];
    expect(body).toMatchObject({
      hostname: 'web-1',
      planId: 'plan-1',
      regionId: 'region-1',
      distro: 'DISTRO_UBUNTU_24_04',
      sshKeyIds: ['key-1'],
      tags: ['team-a', 'backstage-default-component-my-service'],
    });
    expect(body.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(client.waitForVirtualMachineStatus).toHaveBeenCalledWith(
      'vm-1',
      'OPERATION_STATUS_STARTED',
      expect.objectContaining({ timeout: 15 * 60_000, interval: 10_000 }),
    );
    expect(ctx.output).toHaveBeenCalledWith('vmId', 'vm-1');
    expect(ctx.output).toHaveBeenCalledWith('ipv4', '203.0.113.10');
    expect(ctx.output).toHaveBeenCalledWith('ipv6', '2001:db8::10');
    expect(ctx.output).toHaveBeenCalledWith(
      'status',
      'OPERATION_STATUS_STARTED',
    );
    expect(ctx.output).toHaveBeenCalledWith(
      'tag',
      'backstage-default-component-my-service',
    );
  });

  it('orders only once when the task is retried', async () => {
    const client = fakeClient();
    const store = new Map();
    await action(client).handler(
      ctxWith(input, store, { taskId: 'retry-task' }),
    );
    await action(client).handler(
      ctxWith(input, store, { taskId: 'retry-task' }),
    );
    expect(client.virtualMachine.createVirtualMachine).toHaveBeenCalledTimes(1);
  });

  it('reuses the idempotency key when the order failed half-way', async () => {
    const client = fakeClient();
    client.virtualMachine.createVirtualMachine.mockRejectedValueOnce(
      new Error('network'),
    );
    const store = new Map();
    await expect(action(client).handler(ctxWith(input, store))).rejects.toThrow(
      'network',
    );
    await action(client).handler(ctxWith(input, store));
    const [a, b] = client.virtualMachine.createVirtualMachine.mock.calls;
    expect(a[0].idempotencyKey).toBe(b[0].idempotencyKey);
  });

  it('dry run reads the plan and orders nothing', async () => {
    const client = fakeClient();
    const ctx = ctxWith(input, new Map(), { isDryRun: true });
    await action(client).handler(ctx);
    expect(client.marketplace.getMarketplacePlan).toHaveBeenCalledWith(
      'plan-1',
    );
    expect(client.virtualMachine.createVirtualMachine).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('status', 'DRY_RUN');
  });

  it('does not wait when waitForStart is false', async () => {
    const client = fakeClient();
    const ctx = ctxWith({
      ...input,
      waitForStart: false,
      entityRef: undefined,
    });
    await action(client).handler(ctx);
    expect(client.waitForVirtualMachineStatus).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith(
      'status',
      'OPERATION_STATUS_CREATED',
    );
    expect(
      client.virtualMachine.createVirtualMachine.mock.calls[0][0].tags,
    ).toEqual(['team-a']);
  });

  it.each([
    [{ allowCreate: false }, {}, /disabled/],
    [{ allowedPlanIds: ['other'] }, {}, /allowedPlanIds/],
    [{ allowedRegionIds: ['other'] }, {}, /allowedRegionIds/],
    [{}, { hostname: 'Bad_Host' }, /Invalid hostname/],
    [{}, { distro: 'ubuntu' }, /Invalid distro/],
    [{}, { sshKeyIds: [] }, /SSH key/],
    [{}, { entityRef: 'component:default/' }, /Invalid entityRef/],
  ])('refuses %o %o', async (config, over, err) => {
    const client = fakeClient();
    await expect(
      action(client, config).handler(ctxWith({ ...input, ...over })),
    ).rejects.toThrow(err);
    expect(client.virtualMachine.createVirtualMachine).not.toHaveBeenCalled();
  });

  it('allows listed plans and regions', async () => {
    const client = fakeClient();
    await action(client, {
      allowedPlanIds: ['plan-1'],
      allowedRegionIds: ['region-1'],
    }).handler(ctxWith(input));
    expect(client.virtualMachine.createVirtualMachine).toHaveBeenCalled();
  });

  it('enforces maxVmsPerTask', async () => {
    const client = fakeClient();
    const a = action(client);
    await a.handler(ctxWith(input, new Map(), { taskId: 'multi' }));
    await expect(
      a.handler(
        ctxWith({ ...input, hostname: 'web-2' }, new Map(), {
          taskId: 'multi',
        }),
      ),
    ).rejects.toThrow(/maxVmsPerTask/);
    expect(client.virtualMachine.createVirtualMachine).toHaveBeenCalledTimes(1);
  });

  it('fails when the API returns no id', async () => {
    const client = fakeClient();
    client.virtualMachine.createVirtualMachine.mockResolvedValueOnce({} as any);
    await expect(action(client).handler(ctxWith(input))).rejects.toThrow(/id/);
  });

  it('fails clearly without a token', async () => {
    const a = createNodeRingsVmCreateAction({
      config: { ...baseConfig, token: undefined },
    });
    await expect(a.handler(ctxWith(input))).rejects.toThrow(/noderings.token/);
  });

  it('has examples that parse', () => {
    expect(examples.length).toBeGreaterThan(0);
    for (const e of examples) {
      const doc = yaml.parse(e.example);
      expect(doc.steps[0].action).toBe('noderings:vm:create');
    }
  });

  it('says that it is billed', () => {
    expect(action(fakeClient()).description).toMatch(/spends money/);
  });
});
