import type { CacheService } from '@backstage/backend-plugin-api';
import type { VirtualMachine } from 'noderings';

export type Handler = (req: {
  method: string;
  path: string;
  query: URLSearchParams;
  body: any;
}) => { status?: number; body?: unknown; headers?: Record<string, string> };

/** A fetch that answers NodeRings API calls from a handler and records them. */
export function fakeFetch(handler: Handler) {
  const calls: { method: string; path: string; body: any }[] = [];
  const fn = (async (input: any, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: url.pathname, body });
    // Like the real API: list endpoints accept at most 100 items per page.
    const size = Number(
      url.searchParams.get('pageSize') ?? url.searchParams.get('page_size'),
    );
    if (size > 100) {
      return new Response(
        JSON.stringify({
          code: 3,
          message:
            'validation error:\n - page_size: must be greater than or equal to 0 and less than or equal to 100',
        }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      );
    }
    const r = handler({
      method,
      path: url.pathname,
      query: url.searchParams,
      body,
    });
    return new Response(JSON.stringify(r.body ?? {}), {
      status: r.status ?? 200,
      headers: { 'content-type': 'application/json', ...(r.headers ?? {}) },
    });
  }) as typeof fetch;
  return { fetch: fn, calls };
}

/** A simple in-memory cache. */
export function memoryCache(): CacheService {
  const m = new Map<string, any>();
  const svc: CacheService = {
    get: async (k: string) => m.get(k),
    set: async (k: string, v: any) => {
      m.set(k, v);
    },
    delete: async (k: string) => {
      m.delete(k);
    },
    withOptions: () => svc,
  } as any;
  return svc;
}

export const VMS: VirtualMachine[] = [
  {
    id: 'vm-1',
    hostname: 'web-1',
    operationStatus: 'OPERATION_STATUS_STARTED',
    regionCity: 'Ashburn',
    regionCountry: 'US',
    providerName: 'Example Cloud',
    planCode: 'SC-GC-1C-1G-20',
    planBillingType: 'BILLING_TYPE_USAGE',
    cpu: 1,
    memory: 1024,
    ipv4: '203.0.113.10',
    ipv6: '2001:db8::10',
    additionalIpv4: [{ ipAddress: '203.0.113.50' }],
    tags: ['web'],
    createTime: '2026-11-01T00:00:00Z',
  },
  {
    id: 'vm-2',
    hostname: 'db-1',
    operationStatus: 'OPERATION_STATUS_STOPPED',
    tags: ['db'],
  },
  {
    id: 'vm-3',
    hostname: 'gone',
    operationStatus: 'OPERATION_STATUS_DELETED',
    tags: ['web'],
  },
  { id: 'vm-4', hostname: 'other', tags: ['other'] },
];

/** A handler for the API calls the backend makes. */
export function defaultHandler(
  overrides: Partial<Record<string, Handler>> = {},
): Handler {
  return req => {
    const key = `${req.method} ${req.path}`;
    if (overrides[key]) return overrides[key]!(req);
    if (key === 'GET /v1/virtual-machines') {
      return { body: { virtualMachines: VMS, totalCount: VMS.length } };
    }
    const power = req.path.match(
      /^\/v1\/virtual-machines\/([^/:]+):(start|stop|restart)$/,
    );
    if (req.method === 'POST' && power) {
      const vm = VMS.find(v => v.id === power[1]);
      return {
        body: {
          ...vm,
          operationStatus:
            power[2] === 'stop'
              ? 'OPERATION_STATUS_STOPPED'
              : 'OPERATION_STATUS_STARTED',
        },
      };
    }
    const snaps = req.path.match(
      /^\/v1\/virtual-machines\/([^/]+)\/snapshots$/,
    );
    if (snaps) {
      return {
        body: {
          snapshots: [
            {
              id: 's1',
              name: 'weekly',
              snapshotStatus: 'SNAPSHOT_STATUS_ACTIVE',
              timestamps: { createTime: '2026-11-20T00:00:00Z' },
            },
          ],
        },
      };
    }
    if (req.path.startsWith('/v1/dns/zones/')) {
      return {
        body: {
          records: [
            { name: '@', type: 'A', ttl: 300, rdata: ['203.0.113.10'] },
          ],
          totalCount: 1,
        },
      };
    }
    if (key === 'GET /v1/organization') {
      return { body: { organization: { name: 'Example Org' } } };
    }
    return { status: 404, body: { code: 5, message: 'not found' } };
  };
}
