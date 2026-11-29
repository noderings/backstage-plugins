import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { ConflictError } from '@backstage/errors';
import { clientOf, type NodeRingsActionOptions } from '../config';
import { examples } from './upsertDnsRecord.examples';

/** Record types the action writes. */
export const DNS_RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT'] as const;

function norm(name: string): string {
  return name.trim().toLowerCase().replace(/\.$/, '');
}

function sameValues(a: string[], b: string[]): boolean {
  const x = [...a].sort();
  const y = [...b].sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

/**
 * Creates the `noderings:dns:record:upsert` action.
 *
 * @public
 */
export function createNodeRingsDnsRecordUpsertAction(
  options: NodeRingsActionOptions,
) {
  const getClient = clientOf(options);
  return createTemplateAction({
    id: 'noderings:dns:record:upsert',
    description:
      'Creates a record set in a NodeRings hosted DNS zone. Replaces an existing record set with the same name and type only when allowOverwrite is true.',
    examples,
    supportsDryRun: true,
    schema: {
      input: {
        zoneId: z => z.string().min(1).describe('Id of the NodeRings DNS zone'),
        name: z =>
          z
            .string()
            .min(1)
            .max(253)
            .describe('Record name, for example www or @'),
        type: z => z.enum(DNS_RECORD_TYPES).describe('Record type'),
        ttl: z =>
          z
            .number()
            .int()
            .min(30)
            .max(86400)
            .default(300)
            .describe('TTL in seconds'),
        values: z =>
          z
            .array(z.string().min(1))
            .min(1)
            .describe('Record values (rdata), one per entry'),
        allowOverwrite: z =>
          z
            .boolean()
            .default(false)
            .describe(
              'Replace an existing record set with the same name and type',
            ),
      },
      output: {
        name: z => z.string(),
        type: z => z.string(),
        values: z => z.array(z.string()),
      },
    },
    async handler(ctx) {
      const { zoneId, name, type, values } = ctx.input;
      const ttl = ctx.input.ttl ?? 300;
      const client = getClient();
      const existing = await client.dnsRecord.listDnsRecords(zoneId, {
        name,
        type,
      });
      const match = (existing.records ?? []).find(
        r =>
          norm(r.name ?? '') === norm(name) &&
          (r.type ?? '').toUpperCase() === type,
      );
      const unchanged =
        match &&
        sameValues(match.rdata ?? [], values) &&
        (match.ttl ?? ttl) === ttl;
      if (match && !unchanged && !ctx.input.allowOverwrite) {
        throw new ConflictError(
          `A ${type} record set named ${name} already exists in zone ${zoneId}; set allowOverwrite: true to replace it`,
        );
      }
      if (ctx.isDryRun) {
        ctx.logger.info(
          `Dry run: would ${
            match ? 'replace' : 'create'
          } ${type} ${name} -> ${values.join(', ')}`,
        );
      } else if (unchanged) {
        ctx.logger.info(
          `${type} ${name} already has these values; nothing to change`,
        );
      } else {
        await client.dnsRecord.upsertDnsRecord(zoneId, {
          record: { name, type, ttl, rdata: values },
        });
        ctx.logger.info(
          `${match ? 'Replaced' : 'Created'} ${type} ${name} -> ${values.join(
            ', ',
          )}`,
        );
      }
      ctx.output('name', name);
      ctx.output('type', type);
      ctx.output('values', values);
    },
  });
}
