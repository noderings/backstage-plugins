import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import { createServiceFactory } from '@backstage/backend-plugin-api';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import request from 'supertest';
import { nodeRingsPlugin } from './plugin';
import {
  DefaultNodeRingsService,
  nodeRingsServiceRef,
} from './service/NodeRingsService';
import {
  defaultHandler,
  fakeFetch,
  memoryCache,
  type Handler,
} from './__fixtures__/fakeApi';

const entities = [
  {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name: 'web',
      namespace: 'default',
      annotations: {
        'noderings.com/vm-tag': 'web',
        'noderings.com/dns-zone-id': 'zone-1',
      },
    },
    spec: { type: 'service', owner: 'me' },
  },
  {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: { name: 'plain', namespace: 'default' },
    spec: { type: 'service', owner: 'me' },
  },
];

async function start(
  opts: {
    handler?: Handler;
    allowPowerActions?: boolean;
    permission?: AuthorizeResult.ALLOW | AuthorizeResult.DENY;
    token?: string | null;
  } = {},
) {
  const f = fakeFetch(opts.handler ?? defaultHandler());
  const auditor = mockServices.auditor.mock();
  const event = { success: jest.fn(), fail: jest.fn() };
  auditor.createEvent.mockResolvedValue(event);
  const { server } = await startTestBackend({
    features: [
      nodeRingsPlugin,
      catalogServiceMock.factory({ entities }),
      mockServices.permissions.factory({
        result: opts.permission ?? AuthorizeResult.ALLOW,
      }),
      auditor.factory,
      createServiceFactory({
        service: nodeRingsServiceRef,
        deps: {},
        factory: () =>
          new DefaultNodeRingsService({
            config: {
              token: opts.token === null ? undefined : opts.token ?? 't',
              cacheTtlSeconds: 60,
              allowPowerActions: opts.allowPowerActions ?? false,
            },
            logger: mockServices.logger.mock(),
            cache: memoryCache(),
            clientOptions: { fetch: f.fetch, maxRetries: 0 },
          }),
      }),
    ],
  });
  return { server, calls: f.calls, auditor, event };
}

const REF = 'component:default/web';

describe('noderings backend plugin', () => {
  it('serves health without auth', async () => {
    const { server } = await start();
    await request(server)
      .get('/api/noderings/health')
      .set('Authorization', mockCredentials.none.header())
      .expect(200, { ok: true, organizationName: 'Example Org' });
  });

  it('answers 503 on health when not configured', async () => {
    const { server } = await start({ token: null });
    await request(server)
      .get('/api/noderings/health')
      .expect(503, { ok: false });
  });

  it('requires a signed-in user', async () => {
    const { server } = await start();
    await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .set('Authorization', mockCredentials.none.header())
      .expect(401);
    await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .set('Authorization', mockCredentials.service.header())
      .expect(403);
  });

  it('requires entityRef and a valid one', async () => {
    const { server } = await start();
    await request(server)
      .get('/api/noderings/entity/virtual-machines')
      .expect(400);
    await request(server)
      .get('/api/noderings/entity/virtual-machines?entityRef=default/web')
      .expect(400);
    await request(server)
      .get(
        '/api/noderings/entity/virtual-machines?entityRef=component:default/missing',
      )
      .expect(404);
  });

  it('lists the entity VMs and caches them', async () => {
    const { server, calls } = await start();
    const res = await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .expect(200);
    expect(res.body.powerActionsEnabled).toBe(false);
    expect(res.body.items.map((v: any) => v.id)).toEqual(['vm-1']);
    await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .expect(200);
    expect(calls.filter(c => c.path === '/v1/virtual-machines')).toHaveLength(
      1,
    );
    await request(server)
      .get(
        `/api/noderings/entity/virtual-machines?entityRef=${REF}&refresh=true`,
      )
      .expect(200);
    expect(calls.filter(c => c.path === '/v1/virtual-machines')).toHaveLength(
      2,
    );
  });

  it('returns an empty list for an entity without annotations', async () => {
    const { server, calls } = await start();
    await request(server)
      .get(
        '/api/noderings/entity/virtual-machines?entityRef=component:default/plain',
      )
      .expect(200, { items: [], powerActionsEnabled: false });
    expect(calls).toHaveLength(0);
  });

  it('denies without permission', async () => {
    const { server } = await start({ permission: AuthorizeResult.DENY });
    await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .expect(403);
    await request(server)
      .get(`/api/noderings/entity/dns-records?entityRef=${REF}`)
      .expect(403);
  });

  it('serves one owned VM and 404 for others', async () => {
    const { server } = await start();
    await request(server)
      .get(`/api/noderings/virtual-machines/vm-1?entityRef=${REF}`)
      .expect(200)
      .expect(r => expect(r.body.hostname).toBe('web-1'));
    await request(server)
      .get(`/api/noderings/virtual-machines/vm-4?entityRef=${REF}`)
      .expect(404);
    await request(server)
      .get(`/api/noderings/virtual-machines/bad$id?entityRef=${REF}`)
      .expect(400);
  });

  it('serves snapshots of owned VMs only', async () => {
    const { server, calls } = await start();
    const res = await request(server)
      .get(`/api/noderings/virtual-machines/vm-1/snapshots?entityRef=${REF}`)
      .expect(200);
    expect(res.body.items[0].name).toBe('weekly');
    await request(server)
      .get(`/api/noderings/virtual-machines/vm-4/snapshots?entityRef=${REF}`)
      .expect(404);
    expect(
      calls.some(c => c.path === '/v1/virtual-machines/vm-4/snapshots'),
    ).toBe(false);
  });

  it('serves DNS records of the annotated zone', async () => {
    const { server, calls } = await start();
    const res = await request(server)
      .get(`/api/noderings/entity/dns-records?entityRef=${REF}`)
      .expect(200);
    expect(res.body).toEqual({
      zoneId: 'zone-1',
      items: [
        {
          name: '@',
          type: 'A',
          ttl: 300,
          values: ['203.0.113.10'],
          system: false,
        },
      ],
    });
    expect(calls.some(c => c.path === '/v1/dns/zones/zone-1/records')).toBe(
      true,
    );
    await request(server)
      .get(
        '/api/noderings/entity/dns-records?entityRef=component:default/plain',
      )
      .expect(404);
  });

  it('hides power actions when disabled', async () => {
    const { server, calls } = await start({ allowPowerActions: false });
    await request(server)
      .post('/api/noderings/virtual-machines/vm-1/power')
      .send({ entityRef: REF, action: 'stop' })
      .expect(404);
    expect(calls.some(c => c.method === 'POST')).toBe(false);
  });

  it('runs power actions on owned VMs with audit', async () => {
    const { server, calls, auditor, event } = await start({
      allowPowerActions: true,
    });
    const res = await request(server)
      .post('/api/noderings/virtual-machines/vm-1/power')
      .send({ entityRef: REF, action: 'stop' })
      .expect(200);
    expect(res.body.status).toBe('OPERATION_STATUS_STOPPED');
    expect(
      calls.some(
        c => c.method === 'POST' && c.path === '/v1/virtual-machines/vm-1:stop',
      ),
    ).toBe(true);
    expect(auditor.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'virtual-machine-power',
        meta: { vmId: 'vm-1', action: 'stop', entityRef: REF },
      }),
    );
    expect(event.success).toHaveBeenCalled();

    await request(server)
      .post('/api/noderings/virtual-machines/vm-4/power')
      .send({ entityRef: REF, action: 'stop' })
      .expect(404);
    expect(event.fail).toHaveBeenCalled();
    expect(calls.some(c => c.path === '/v1/virtual-machines/vm-4:stop')).toBe(
      false,
    );

    await request(server)
      .post('/api/noderings/virtual-machines/vm-1/power')
      .send({ entityRef: REF, action: 'destroy' })
      .expect(400);
  });

  it('denies power without permission', async () => {
    const { server } = await start({
      allowPowerActions: true,
      permission: AuthorizeResult.DENY,
    });
    await request(server)
      .post('/api/noderings/virtual-machines/vm-1/power')
      .send({ entityRef: REF, action: 'stop' })
      .expect(403);
  });

  it('maps NodeRings errors without leaking details', async () => {
    const { server } = await start({
      handler: defaultHandler({
        'GET /v1/virtual-machines': () => ({
          status: 401,
          body: { code: 16, message: 'token abc123 revoked' },
        }),
      }),
    });
    const res = await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .expect(502);
    expect(res.body.error).toEqual({
      name: 'NodeRingsAuthError',
      message: 'NodeRings token invalid or lacks permission',
    });
    expect(JSON.stringify(res.body)).not.toContain('abc123');
  });

  it('maps rate limits to 503 with Retry-After', async () => {
    const { server } = await start({
      handler: defaultHandler({
        'GET /v1/virtual-machines': () => ({
          status: 429,
          body: { code: 8, message: 'slow' },
          headers: { 'retry-after': '12' },
        }),
      }),
    });
    const res = await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .expect(503);
    expect(res.headers['retry-after']).toBe('12');
  });

  it('answers 503 when not configured', async () => {
    const { server } = await start({ token: null });
    await request(server)
      .get(`/api/noderings/entity/virtual-machines?entityRef=${REF}`)
      .expect(503);
  });
});
