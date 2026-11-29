import {
  Progress,
  ResponseErrorPanel,
  Table,
  type TableColumn,
} from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import type { DnsRecordSummary } from '@noderings/backstage-plugin-noderings-common';
import useAsync from 'react-use/esm/useAsync';
import { nodeRingsApiRef } from '../api';

const columns: TableColumn<DnsRecordSummary>[] = [
  { title: 'Name', field: 'name', highlight: true },
  { title: 'Type', field: 'type' },
  { title: 'TTL', render: r => (r.ttl ? String(r.ttl) : '–') },
  {
    title: 'Values',
    render: r => (
      <>
        {r.values.map((v, i) => (
          <div key={i}>{v}</div>
        ))}
      </>
    ),
  },
];

/**
 * Records of the DNS zone in the entity's `noderings.com/dns-zone-id` annotation.
 *
 * @public
 */
export function DnsRecordsTable(props: { entityRef: string }) {
  const api = useApi(nodeRingsApiRef);
  const { value, loading, error } = useAsync(
    () => api.getEntityDnsRecords(props.entityRef),
    [api, props.entityRef],
  );
  if (loading) return <Progress />;
  if (error) return <ResponseErrorPanel error={error} />;
  return (
    <Table
      title="DNS records"
      subtitle={value ? `Zone ${value.zoneId}` : undefined}
      options={{
        paging: (value?.items.length ?? 0) > 20,
        pageSize: 20,
        padding: 'dense',
      }}
      columns={columns}
      data={value?.items ?? []}
    />
  );
}
