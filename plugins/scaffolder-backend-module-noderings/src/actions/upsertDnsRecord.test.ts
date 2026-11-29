import yaml from 'yaml';
import { createNodeRingsDnsRecordUpsertAction } from './upsertDnsRecord';
import { baseConfig, ctxWith } from '../__testUtils__/context';
import { examples } from './upsertDnsRecord.examples';

function fakeClient(records: any[] = []) {
  return {
    dnsZone: {
      getDnsZone: jest.fn(async () => ({
        zone: { id: 'z1', name: 'example.com' },
      })),
    },
    dnsRecord: {
      listDnsRecords: jest.fn(async () => ({ records })),
      upsertDnsRecord: jest.fn(async (_z: string, b: any) => b.record),
    },
  };
}

const action = (client: any) =>
  createNodeRingsDnsRecordUpsertAction({
    config: baseConfig,
    clientFactory: () => client,
  });

const input = {
  zoneId: 'z1',
  name: 'www',
  type: 'A',
  ttl: 300,
  values: ['203.0.113.10'],
  allowOverwrite: false,
};

describe('noderings:dns:record:upsert', () => {
  it('creates a new record set', async () => {
    const client = fakeClient();
    const ctx = ctxWith(input);
    await action(client).handler(ctx);
    expect(client.dnsRecord.listDnsRecords).toHaveBeenCalledWith('z1', {
      name: 'www',
      type: 'A',
    });
    expect(client.dnsRecord.upsertDnsRecord).toHaveBeenCalledWith('z1', {
      record: { name: 'www', type: 'A', ttl: 300, rdata: ['203.0.113.10'] },
    });
    expect(ctx.output).toHaveBeenCalledWith('values', ['203.0.113.10']);
  });

  it('refuses to overwrite a different record set', async () => {
    const client = fakeClient([
      { name: 'www', type: 'A', ttl: 300, rdata: ['203.0.113.99'] },
    ]);
    await expect(action(client).handler(ctxWith(input))).rejects.toThrow(
      /allowOverwrite/,
    );
    expect(client.dnsRecord.upsertDnsRecord).not.toHaveBeenCalled();
  });

  it('overwrites when allowed', async () => {
    const client = fakeClient([
      { name: 'WWW.', type: 'A', ttl: 300, rdata: ['203.0.113.99'] },
    ]);
    await action(client).handler(ctxWith({ ...input, allowOverwrite: true }));
    expect(client.dnsRecord.upsertDnsRecord).toHaveBeenCalled();
  });

  it('does nothing when the record set already matches', async () => {
    const client = fakeClient([
      { name: 'www', type: 'A', ttl: 300, rdata: ['203.0.113.10'] },
    ]);
    await action(client).handler(ctxWith(input));
    expect(client.dnsRecord.upsertDnsRecord).not.toHaveBeenCalled();
  });

  it('dry run checks only', async () => {
    const client = fakeClient();
    await action(client).handler(ctxWith(input, new Map(), { isDryRun: true }));
    expect(client.dnsRecord.upsertDnsRecord).not.toHaveBeenCalled();
    const c2 = fakeClient([
      { name: 'www', type: 'A', ttl: 300, rdata: ['203.0.113.99'] },
    ]);
    await expect(
      action(c2).handler(ctxWith(input, new Map(), { isDryRun: true })),
    ).rejects.toThrow(/allowOverwrite/);
  });

  it.each([
    ['www.example.com', 'www'],
    ['WWW.Example.com.', 'www'],
    ['example.com.', '@'],
    ['@', '@'],
    ['a.b', 'a.b'],
  ])('writes %s as the zone-relative name %s', async (name, rel) => {
    const client = fakeClient();
    const ctx = ctxWith({ ...input, name });
    await action(client).handler(ctx);
    expect(client.dnsRecord.listDnsRecords).toHaveBeenCalledWith('z1', {
      name: rel,
      type: 'A',
    });
    expect(client.dnsRecord.upsertDnsRecord).toHaveBeenCalledWith('z1', {
      record: expect.objectContaining({ name: rel }),
    });
    expect(ctx.output).toHaveBeenCalledWith('name', rel);
  });

  it('refuses to overwrite a record set given by its full name', async () => {
    const client = fakeClient([
      { name: 'www', type: 'A', ttl: 300, rdata: ['203.0.113.99'] },
    ]);
    await expect(
      action(client).handler(ctxWith({ ...input, name: 'www.example.com.' })),
    ).rejects.toThrow(/allowOverwrite/);
    expect(client.dnsRecord.upsertDnsRecord).not.toHaveBeenCalled();
  });

  it.each([
    ['TXT', ['"hello world"'], ['hello world']],
    ['CNAME', ['target.example.net.'], ['Target.example.net']],
    ['MX', ['10 mail.example.net.'], ['10  mail.example.net']],
    ['AAAA', ['2001:db8::1'], ['2001:0db8:0000::1']],
  ])(
    'treats %s values as the API returns them as unchanged',
    async (type, stored, given) => {
      const client = fakeClient([
        { name: 'www', type, ttl: 300, rdata: stored },
      ]);
      await action(client).handler(ctxWith({ ...input, type, values: given }));
      expect(client.dnsRecord.upsertDnsRecord).not.toHaveBeenCalled();
    },
  );

  it('has examples that parse', () => {
    for (const e of examples) {
      expect(yaml.parse(e.example).steps[0].action).toBe(
        'noderings:dns:record:upsert',
      );
    }
  });
});
