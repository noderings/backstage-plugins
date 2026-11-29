import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { ConflictError } from '@backstage/errors';
import { clientOf, type NodeRingsActionOptions } from '../config';
import { examples } from './upsertDnsRecord.examples';

/** Record types the action writes. */
export const DNS_RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT'] as const;

function bareName(name: string): string {
  return name.trim().toLowerCase().replace(/\.$/, '');
}

/**
 * The record name relative to the zone, as the API stores it: `www`, or `@`
 * for the apex. Accepts `www`, `www.example.com` and `www.example.com.`.
 */
export function relativeName(name: string, zoneName: string): string {
  const n = bareName(name);
  const zone = bareName(zoneName);
  if (n === '' || n === '@' || (zone && n === zone)) return '@';
  if (zone && n.endsWith(`.${zone}`)) return n.slice(0, -(zone.length + 1));
  return n;
}

/**
 * A value in the form the API returns it, so that a rerun with the same
 * input compares equal: TXT values come back quoted, CNAME and MX targets
 * with a trailing dot, IPv6 addresses compressed.
 */
export function normalizeValue(type: string, value: string): string {
  const v = value.trim();
  switch (type) {
    case 'TXT':
      return /^".*"$/s.test(v) ? v.slice(1, -1).replace(/\\"/g, '"') : v;
    case 'CNAME':
    case 'MX':
      return v.toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
    case 'AAAA':
      try {
        return new URL(`http://[${v}]/`).hostname.slice(1, -1);
      } catch {
        return v.toLowerCase();
      }
    default:
      return v;
  }
}

function sameValues(type: string, a: string[], b: string[]): boolean {
  const x = a.map(v => normalizeValue(type, v)).sort();
  const y = b.map(v => normalizeValue(type, v)).sort();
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
            .describe(
              'Record name relative to the zone (www, @ for the apex) or fully qualified (www.example.com)',
            ),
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
      const { zoneId, type, values } = ctx.input;
      const ttl = ctx.input.ttl ?? 300;
      const client = getClient();
      const { zone } = await client.dnsZone.getDnsZone(zoneId);
      // The API stores names relative to the zone and filters by that name
      // only, so look up and write the relative name.
      const name = relativeName(ctx.input.name, zone?.name ?? '');
      const existing = await client.dnsRecord.listDnsRecords(zoneId, {
        name,
        type,
      });
      const match = (existing.records ?? []).find(
        r =>
          relativeName(r.name ?? '', zone?.name ?? '') === name &&
          (r.type ?? '').toUpperCase() === type,
      );
      const unchanged =
        match &&
        sameValues(type, match.rdata ?? [], values) &&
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
