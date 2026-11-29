import { mockServices } from '@backstage/backend-test-utils';
import { DefaultNodeRingsService, vmListCacheKey } from './NodeRingsService';
import {
  defaultHandler,
  fakeFetch,
  memoryCache,
} from '../__fixtures__/fakeApi';
import { readBackendConfig } from './config';
import { mapNodeRingsError, NodeRingsNotConfiguredError } from './errors';
import { NodeRings } from 'noderings';

function make(
  handler = defaultHandler(),
  config: Partial<ReturnType<typeof readBackendConfig>> = {},
) {
  const f = fakeFetch(handler);
  const cache = memoryCache();
  const svc = new DefaultNodeRingsService({
    config: {
      token: 't',
      cacheTtlSeconds: 60,
      allowPowerActions: true,
      ...config,
    },
    logger: mockServices.logger.mock(),
    cache,
    clientOptions: { fetch: f.fetch, maxRetries: 0 },
  });
  return { svc, calls: f.calls, cache };
}

describe('DefaultNodeRingsService', () => {
  it('lists VMs by tag, skips deleted ones and maps them', async () => {
    const { svc } = make();
    const vms = await svc.listVirtualMachines({ vmTag: 'web', vmIds: [] });
    expect(vms).toEqual([
      expect.objectContaining({
        id: 'vm-1',
        hostname: 'web-1',
        status: 'OPERATION_STATUS_STARTED',
        city: 'Ashburn',
        provider: 'Example Cloud',
        vcpus: 1,
        memoryMb: 1024,
        additionalIpv4: ['203.0.113.50'],
        tags: ['web'],
      }),
    ]);
  });

  it('lists VMs by id and sorts by hostname', async () => {
    const { svc } = make();
    const vms = await svc.listVirtualMachines({ vmIds: ['vm-1', 'vm-2'] });
    expect(vms.map(v => v.hostname)).toEqual(['db-1', 'web-1']);
  });

  it('returns nothing without annotations and makes no call', async () => {
    const { svc, calls } = make();
    expect(await svc.listVirtualMachines({ vmIds: [] })).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('serves the second list from the cache, refresh bypasses it', async () => {
    const { svc, calls } = make();
    const a = { vmTag: 'web', vmIds: [] };
    await svc.listVirtualMachines(a);
    await svc.listVirtualMachines(a);
    expect(calls.filter(c => c.path === '/v1/virtual-machines')).toHaveLength(
      1,
    );
    await svc.listVirtualMachines(a, { refresh: true });
    expect(calls.filter(c => c.path === '/v1/virtual-machines')).toHaveLength(
      2,
    );
  });

  it('only returns owned VMs', async () => {
    const { svc } = make();
    await expect(
      svc.getOwnedVirtualMachine({ vmTag: 'web', vmIds: [] }, 'vm-4'),
    ).rejects.toThrow(/does not belong/);
    await expect(
      svc.getOwnedVirtualMachine({ vmTag: 'web', vmIds: [] }, 'vm-1'),
    ).resolves.toMatchObject({ id: 'vm-1' });
  });

  it('runs power actions on owned VMs and invalidates the cache', async () => {
    const { svc, calls, cache } = make();
    const a = { vmTag: 'web', vmIds: [] };
    await svc.listVirtualMachines(a);
    expect(await cache.get(vmListCacheKey(a))).toBeDefined();
    const vm = await svc.power(a, 'vm-1', 'stop');
    expect(vm.status).toBe('OPERATION_STATUS_STOPPED');
    expect(
      calls.some(
        c => c.method === 'POST' && c.path === '/v1/virtual-machines/vm-1:stop',
      ),
    ).toBe(true);
    expect(await cache.get(vmListCacheKey(a))).toBeUndefined();
    await svc.power(a, 'vm-1', 'start');
    await svc.power(a, 'vm-1', 'restart');
    expect(
      calls.some(c => c.path === '/v1/virtual-machines/vm-1:restart'),
    ).toBe(true);
    await expect(svc.power(a, 'vm-4', 'stop')).rejects.toThrow(
      /does not belong/,
    );
  });

  it('lists snapshots and DNS records', async () => {
    const { svc } = make();
    expect(await svc.listSnapshots('vm-1')).toEqual([
      {
        id: 's1',
        name: 'weekly',
        description: undefined,
        status: 'SNAPSHOT_STATUS_ACTIVE',
        createdAt: '2026-11-20T00:00:00Z',
      },
    ]);
    expect(await svc.listDnsRecords('z1')).toEqual([
      {
        name: '@',
        type: 'A',
        ttl: 300,
        values: ['203.0.113.10'],
        system: false,
      },
    ]);
  });

  it('pages through DNS records 100 at a time', async () => {
    const all = Array.from({ length: 150 }, (_, i) => ({
      name: `r${i}`,
      type: 'A',
      ttl: 300,
      rdata: ['203.0.113.1'],
    }));
    const { svc, calls } = make(req => {
      const page = Number(req.query.get('page') ?? 0);
      const size = Number(
        req.query.get('pageSize') ?? req.query.get('page_size'),
      );
      return {
        body: {
          records: all.slice(page * size, (page + 1) * size),
          totalCount: all.length,
        },
      };
    });
    const records = await svc.listDnsRecords('z1');
    expect(records).toHaveLength(150);
    expect(records[149].name).toBe('r149');
    expect(calls).toHaveLength(2);
  });

  it('reports health and caches it', async () => {
    const { svc, calls } = make();
    expect(await svc.health()).toEqual({
      ok: true,
      organizationName: 'Example Org',
    });
    await svc.health();
    expect(calls.filter(c => c.path === '/v1/organization')).toHaveLength(1);
  });

  it('reports unhealthy on API errors', async () => {
    const { svc } = make(
      defaultHandler({
        'GET /v1/organization': () => ({
          status: 401,
          body: { code: 16, message: 'bad token' },
        }),
      }),
    );
    expect(await svc.health()).toEqual({ ok: false });
  });

  it('works unconfigured', async () => {
    const svc = new DefaultNodeRingsService({
      config: { cacheTtlSeconds: 60, allowPowerActions: false },
      logger: mockServices.logger.mock(),
      cache: memoryCache(),
    });
    expect(svc.configured).toBe(false);
    expect(svc.powerActionsEnabled).toBe(false);
    expect(await svc.health()).toEqual({ ok: false });
    await expect(
      svc.listVirtualMachines({ vmTag: 'x', vmIds: [] }),
    ).rejects.toBeInstanceOf(NodeRingsNotConfiguredError);
  });
});

describe('readBackendConfig', () => {
  it('reads defaults and values', () => {
    expect(readBackendConfig(mockServices.rootConfig({ data: {} }))).toEqual({
      token: undefined,
      organizationId: undefined,
      baseUrl: undefined,
      cacheTtlSeconds: 60,
      allowPowerActions: false,
    });
    expect(
      readBackendConfig(
        mockServices.rootConfig({
          data: {
            noderings: {
              token: ' t ',
              cacheTtlSeconds: 5,
              allowPowerActions: true,
              baseUrl: 'https://x',
            },
          },
        }),
      ),
    ).toMatchObject({
      token: 't',
      cacheTtlSeconds: 5,
      allowPowerActions: true,
      baseUrl: 'https://x',
    });
  });
});

describe('mapNodeRingsError', () => {
  async function errorFor(
    status: number,
    body: object,
    headers: Record<string, string> = {},
  ) {
    const f = fakeFetch(() => ({ status, body, headers }));
    const c = new NodeRings({ token: 't', fetch: f.fetch, maxRetries: 0 });
    try {
      await c.organization.getOrganization();
    } catch (e) {
      return e;
    }
    throw new Error('no error');
  }

  it.each([
    [
      401,
      { code: 16, message: 'x' },
      502,
      'NodeRings token invalid or lacks permission',
    ],
    [
      403,
      { code: 7, message: 'x' },
      502,
      'NodeRings token invalid or lacks permission',
    ],
    [404, { code: 5, message: 'x' }, 404, 'Not found in NodeRings'],
    [
      409,
      { code: 6, message: 'x' },
      409,
      'The change conflicts with the current state in NodeRings',
    ],
    [400, { code: 3, message: 'bad hostname' }, 400, 'bad hostname'],
    [500, { code: 13, message: 'boom' }, 502, 'NodeRings API error (HTTP 500)'],
    [
      400,
      { code: 9, message: 'operation in progress' },
      409,
      'Another operation on this virtual machine is still running',
    ],
  ])('maps HTTP %s', async (status, body, want, message) => {
    const m = mapNodeRingsError(await errorFor(status, body));
    expect(m).toMatchObject({ status: want, message });
  });

  it('maps 429 to 503 with Retry-After', async () => {
    const m = mapNodeRingsError(
      await errorFor(
        429,
        { code: 8, message: 'slow down' },
        { 'retry-after': '7' },
      ),
    );
    expect(m).toMatchObject({ status: 503, retryAfterSeconds: 7 });
    const d = mapNodeRingsError(
      await errorFor(429, { code: 8, message: 'slow down' }),
    );
    expect(d?.retryAfterSeconds).toBe(30);
  });

  it('maps quota errors to 409 with the reason', async () => {
    const m = mapNodeRingsError(
      await errorFor(429, {
        code: 8,
        message: 'limit',
        details: [
          {
            '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
            reason: 'VM_LIMIT_REACHED',
          },
        ],
      }),
    );
    expect(m).toMatchObject({
      status: 409,
      message: 'NodeRings quota exceeded: VM_LIMIT_REACHED',
    });
  });

  it('maps network errors to 503', async () => {
    const c = new NodeRings({
      token: 't',
      maxRetries: 0,
      fetch: (async () => {
        throw new TypeError('fetch failed');
      }) as any,
    });
    const e = await c.organization.getOrganization().catch(x => x);
    expect(mapNodeRingsError(e)).toMatchObject({ status: 503 });
  });

  it('ignores other errors and maps not configured', () => {
    expect(mapNodeRingsError(new Error('x'))).toBeUndefined();
    expect(mapNodeRingsError(new NodeRingsNotConfiguredError())).toMatchObject({
      status: 503,
    });
  });
});
