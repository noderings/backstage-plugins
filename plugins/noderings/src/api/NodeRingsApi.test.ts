import { NodeRingsClient } from './NodeRingsApi';

function setup(status = 200, body: unknown = { items: [] }) {
  const fetch = jest.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
  );
  const client = new NodeRingsClient({
    discoveryApi: { getBaseUrl: async () => 'http://backstage/api/noderings' },
    fetchApi: { fetch } as any,
  });
  return { client, fetch };
}

describe('NodeRingsClient', () => {
  it('calls the backend routes', async () => {
    const { client, fetch } = setup();
    await client.getEntityVirtualMachines('component:default/web');
    await client.getEntityVirtualMachines('component:default/web', {
      refresh: true,
    });
    await client.getSnapshots('component:default/web', 'vm 1');
    await client.getEntityDnsRecords('component:default/web');
    await client.power('component:default/web', 'vm-1', 'stop');
    const urls = (fetch.mock.calls as any[]).map(c => c[0]);
    expect(urls).toEqual([
      'http://backstage/api/noderings/entity/virtual-machines?entityRef=component%3Adefault%2Fweb',
      'http://backstage/api/noderings/entity/virtual-machines?entityRef=component%3Adefault%2Fweb&refresh=true',
      'http://backstage/api/noderings/virtual-machines/vm%201/snapshots?entityRef=component%3Adefault%2Fweb',
      'http://backstage/api/noderings/entity/dns-records?entityRef=component%3Adefault%2Fweb',
      'http://backstage/api/noderings/virtual-machines/vm-1/power',
    ]);
    const init = (fetch.mock.calls as any[])[4][1];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      entityRef: 'component:default/web',
      action: 'stop',
    });
  });

  it('throws ResponseError on failure', async () => {
    const { client } = setup(502, {
      error: {
        name: 'NodeRingsAuthError',
        message: 'NodeRings token invalid or lacks permission',
      },
      response: { statusCode: 502 },
    });
    await expect(
      client.getEntityVirtualMachines('component:default/web'),
    ).rejects.toMatchObject({
      name: 'ResponseError',
    });
  });
});
