import {
  InfoCard,
  Progress,
  ResponseErrorPanel,
  Table,
  type TableColumn,
} from '@backstage/core-components';
import Box from '@material-ui/core/Box';
import Chip from '@material-ui/core/Chip';
import IconButton from '@material-ui/core/IconButton';
import Tooltip from '@material-ui/core/Tooltip';
import Typography from '@material-ui/core/Typography';
import RefreshIcon from '@material-ui/icons/Refresh';
import {
  vmStatusLabel,
  type VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';
import { AnnotationHint } from './AnnotationHint';
import { StatusChip } from './StatusChip';
import { location } from './format';
import { useVirtualMachines } from './useVirtualMachines';

const columns: TableColumn<VirtualMachineSummary>[] = [
  { title: 'Hostname', field: 'hostname', highlight: true },
  {
    title: 'Status',
    cellStyle: { whiteSpace: 'nowrap' },
    render: vm => <StatusChip status={vm.status} />,
  },
  { title: 'Location', render: vm => location(vm) },
  { title: 'Provider', render: vm => vm.provider ?? '–' },
  {
    title: 'IPv4',
    cellStyle: { whiteSpace: 'nowrap' },
    render: vm => vm.ipv4 ?? '–',
  },
  {
    title: 'Tags',
    render: vm => vm.tags.map(t => <Chip key={t} label={t} size="small" />),
  },
];

/** Counts servers by status label, for example "2 Running, 1 Stopped". */
export function statusCounts(items: VirtualMachineSummary[]): string {
  const counts = new Map<string, number>();
  for (const vm of items) {
    const l = vmStatusLabel(vm.status);
    counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  return [...counts.entries()].map(([l, n]) => `${n} ${l}`).join(', ');
}

/**
 * Entity card listing the NodeRings servers of the entity.
 *
 * @public
 */
export function VirtualMachinesCard() {
  const { value, loading, error, refresh } = useVirtualMachines();
  const action = (
    <Tooltip title="Refresh">
      <IconButton aria-label="Refresh" onClick={refresh} size="small">
        <RefreshIcon />
      </IconButton>
    </Tooltip>
  );
  let body;
  if (loading && !value) body = <Progress />;
  else if (error) body = <ResponseErrorPanel error={error} />;
  else if (!value?.items.length) body = <AnnotationHint />;
  else {
    body = (
      <>
        <Box px={2} pb={1}>
          <Typography variant="body2" color="textSecondary">
            {statusCounts(value.items)}
          </Typography>
        </Box>
        <Table
          options={{
            paging: false,
            search: false,
            toolbar: false,
            padding: 'dense',
          }}
          columns={columns}
          data={value.items}
        />
      </>
    );
  }
  return (
    <InfoCard title="NodeRings servers" action={action} noPadding>
      {body}
    </InfoCard>
  );
}
