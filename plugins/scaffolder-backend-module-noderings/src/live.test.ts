// Live tests against the real NodeRings API, skipped unless configured:
// - NODERINGS_TOKEN + NODERINGS_TEST_ZONE_ID: upsert a throwaway TXT record and delete it.
// - additionally NODERINGS_TEST_BILLED=1, NODERINGS_TEST_PLAN_ID, NODERINGS_TEST_REGION_ID and
//   NODERINGS_TEST_SSH_KEY_ID: order a billed server through noderings:vm:create and delete it
//   through noderings:vm:delete. This spends money.
import { NodeRings } from 'noderings';
import { createNodeRingsDnsRecordUpsertAction } from './actions/upsertDnsRecord';
import { createNodeRingsVmCreateAction } from './actions/createVm';
import { createNodeRingsVmDeleteAction } from './actions/deleteVm';
import { baseConfig, ctxWith } from './__testUtils__/context';

const env = process.env;
const token = env.NODERINGS_TOKEN;
const zoneId = env.NODERINGS_TEST_ZONE_ID;
const billed =
  env.NODERINGS_TEST_BILLED === '1' &&
  env.NODERINGS_TEST_PLAN_ID &&
  env.NODERINGS_TEST_REGION_ID &&
  env.NODERINGS_TEST_SSH_KEY_ID;

const config = { ...baseConfig, token, maxVmsPerTask: 1 };
const suffix = Math.random().toString(36).slice(2, 8);

(token && zoneId ? describe : describe.skip)('live DNS upsert', () => {
  jest.setTimeout(60_000);
  it('creates and removes a TXT record', async () => {
    const name = `backstage-test-${suffix}`;
    const client = new NodeRings({ token });
    try {
      const ctx = ctxWith({
        zoneId,
        name,
        type: 'TXT',
        ttl: 300,
        values: ['backstage-plugin live test'],
        allowOverwrite: false,
      });
      await createNodeRingsDnsRecordUpsertAction({ config }).handler(ctx);
      const res = await client.dnsRecord.listDnsRecords(zoneId!, {
        name,
        type: 'TXT',
      });
      expect(res.records?.length).toBe(1);
    } finally {
      await client.dnsRecord
        .deleteDnsRecord(zoneId!, { name, type: 'TXT' })
        .catch(() => undefined);
    }
  });
});

(token && billed ? describe : describe.skip)(
  'live VM create and delete (billed)',
  () => {
    jest.setTimeout(35 * 60_000);
    it('orders a server, waits for it, then deletes it', async () => {
      const hostname = `backstage-test-${suffix}`;
      const client = new NodeRings({ token });
      let vmId: string | undefined;
      try {
        const ctx = ctxWith({
          hostname,
          planId: env.NODERINGS_TEST_PLAN_ID,
          regionId: env.NODERINGS_TEST_REGION_ID,
          distro: 'DISTRO_DEBIAN_13',
          sshKeyIds: [env.NODERINGS_TEST_SSH_KEY_ID],
          entityRef: `resource:default/${hostname}`,
          waitForStart: true,
          waitTimeoutMinutes: 30,
        });
        await createNodeRingsVmCreateAction({ config }).handler(ctx);
        vmId = (ctx.output as jest.Mock).mock.calls.find(
          c => c[0] === 'vmId',
        )?.[1];
        expect(vmId).toBeTruthy();
        const del = ctxWith({ vmId, confirmHostname: hostname });
        await createNodeRingsVmDeleteAction({ config }).handler(del);
        vmId = undefined;
      } finally {
        if (vmId)
          await client.virtualMachine
            .deleteVirtualMachine(vmId)
            .catch(() => undefined);
      }
    });
  },
);
