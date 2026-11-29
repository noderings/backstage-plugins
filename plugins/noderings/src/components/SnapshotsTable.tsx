import {
  Progress,
  ResponseErrorPanel,
  Table,
  type TableColumn,
} from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import Typography from '@material-ui/core/Typography';
import type { SnapshotSummary } from '@noderings/backstage-plugin-noderings-common';
import useAsync from 'react-use/esm/useAsync';
import { nodeRingsApiRef } from '../api';
import { date } from './format';

const columns: TableColumn<SnapshotSummary>[] = [
  { title: 'Name', render: s => s.name ?? s.id },
  { title: 'Description', render: s => s.description ?? '–' },
  {
    title: 'Status',
    render: s =>
      s.status?.replace(/^SNAPSHOT_(OPERATION_)?STATUS_/, '').toLowerCase() ??
      '–',
  },
  { title: 'Created', render: s => date(s.createdAt) },
];

/**
 * Snapshots of one NodeRings server. Loaded when shown (on row expand).
 *
 * @public
 */
export function SnapshotsTable(props: { entityRef: string; vmId: string }) {
  const api = useApi(nodeRingsApiRef);
  const { value, loading, error } = useAsync(
    () => api.getSnapshots(props.entityRef, props.vmId),
    [api, props.entityRef, props.vmId],
  );
  if (loading) return <Progress />;
  if (error) return <ResponseErrorPanel error={error} />;
  if (!value?.items.length) {
    return (
      <Typography variant="body2" style={{ padding: 16 }}>
        No snapshots.
      </Typography>
    );
  }
  return (
    <Table
      title="Snapshots"
      options={{ paging: false, search: false, padding: 'dense' }}
      columns={columns}
      data={value.items}
    />
  );
}
