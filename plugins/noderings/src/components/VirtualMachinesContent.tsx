import {
  Content,
  InfoCard,
  Link,
  Progress,
  ResponseErrorPanel,
  Table,
  type TableColumn,
} from '@backstage/core-components';
import { useEntity } from '@backstage/plugin-catalog-react';
import { usePermission } from '@backstage/plugin-permission-react';
import Box from '@material-ui/core/Box';
import Button from '@material-ui/core/Button';
import Grid from '@material-ui/core/Grid';
import Typography from '@material-ui/core/Typography';
import RefreshIcon from '@material-ui/icons/Refresh';
import {
  nodeRingsVirtualMachinePowerPermission,
  readNodeRingsAnnotations,
  type VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';
import { AnnotationHint } from './AnnotationHint';
import { DnsRecordsTable } from './DnsRecordsTable';
import { PowerButton } from './PowerButton';
import { SnapshotsTable } from './SnapshotsTable';
import { StatusChip } from './StatusChip';
import { TagChips } from './TagChips';
import { statusCounts } from './VirtualMachinesCard';
import { billing, date, location, size } from './format';
import { useVirtualMachines } from './useVirtualMachines';

function TwoLines(props: { main: string; sub?: string }) {
  return (
    <>
      <Typography variant="body2" style={{ whiteSpace: 'nowrap' }}>
        {props.main}
      </Typography>
      {props.sub && (
        <Typography
          variant="caption"
          color="textSecondary"
          style={{ whiteSpace: 'nowrap' }}
        >
          {props.sub}
        </Typography>
      )}
    </>
  );
}

/**
 * Entity tab with the NodeRings servers of the entity, their snapshots and
 * the records of its DNS zone.
 *
 * @public
 */
export function VirtualMachinesContent() {
  const { entity } = useEntity();
  const { dnsZoneId } = readNodeRingsAnnotations(entity);
  const { value, loading, error, refresh, entityRef } = useVirtualMachines();
  const { allowed: powerAllowed } = usePermission({
    permission: nodeRingsVirtualMachinePowerPermission,
  });
  const showPower = Boolean(value?.powerActionsEnabled && powerAllowed);

  const columns: TableColumn<VirtualMachineSummary>[] = [
    {
      title: 'Hostname',
      field: 'hostname',
      highlight: true,
      render: vm => (
        <TwoLines main={vm.hostname} sub={`created ${date(vm.createdAt)}`} />
      ),
    },
    {
      title: 'Status',
      cellStyle: { whiteSpace: 'nowrap' },
      render: vm => <StatusChip status={vm.status} />,
    },
    {
      title: 'Location',
      render: vm => <TwoLines main={location(vm)} sub={vm.provider} />,
    },
    {
      title: 'Plan',
      render: vm => (
        <TwoLines
          main={vm.planCode ?? '–'}
          sub={[size(vm), billing(vm.billingType)]
            .filter(s => s && s !== '–')
            .join(' · ')}
        />
      ),
    },
    {
      title: 'Addresses',
      render: vm => (
        <TwoLines
          main={
            [vm.ipv4, ...vm.additionalIpv4].filter(Boolean).join(', ') || '–'
          }
          sub={vm.ipv6}
        />
      ),
    },
  ];
  if (showPower) {
    columns.push({
      title: 'Power',
      cellStyle: { whiteSpace: 'nowrap' },
      render: vm => (
        <Box display="flex" style={{ gap: 4 }}>
          {vm.status === 'OPERATION_STATUS_STOPPED' ? (
            <PowerButton
              entityRef={entityRef}
              vm={vm}
              action="start"
              onDone={refresh}
            />
          ) : (
            <>
              <PowerButton
                entityRef={entityRef}
                vm={vm}
                action="restart"
                onDone={refresh}
              />
              <PowerButton
                entityRef={entityRef}
                vm={vm}
                action="stop"
                onDone={refresh}
              />
            </>
          )}
        </Box>
      ),
    });
  }

  let servers;
  if (loading && !value) servers = <Progress />;
  else if (error) {
    servers = (
      <>
        <ResponseErrorPanel error={error} />
        <Button onClick={refresh} variant="outlined" style={{ marginTop: 8 }}>
          Retry
        </Button>
      </>
    );
  } else if (!value?.items.length) {
    servers = <AnnotationHint />;
  } else {
    servers = (
      <Table
        title="NodeRings servers"
        subtitle={statusCounts(value.items)}
        options={{
          paging: value.items.length > 20,
          pageSize: 20,
          padding: 'dense',
        }}
        columns={columns}
        data={value.items}
        actions={[
          {
            icon: () => <RefreshIcon />,
            tooltip: 'Refresh',
            isFreeAction: true,
            onClick: () => refresh(),
          },
        ]}
        detailPanel={({ rowData }) => (
          <Box px={4} pb={2}>
            <Box display="flex" alignItems="center" py={1} style={{ gap: 8 }}>
              <Typography variant="body2" color="textSecondary">
                Tags
              </Typography>
              <TagChips tags={rowData.tags} maxWidth={400} />
            </Box>
            <SnapshotsTable entityRef={entityRef} vmId={rowData.id} />
          </Box>
        )}
      />
    );
  }

  return (
    <Content>
      <Grid container spacing={3}>
        <Grid item xs={12}>
          {servers}
        </Grid>
        {dnsZoneId && (
          <Grid item xs={12}>
            <DnsRecordsTable entityRef={entityRef} />
          </Grid>
        )}
        <Grid item xs={12}>
          <InfoCard>
            <Typography variant="body2">
              Servers are <Link to="https://noderings.com">NodeRings</Link>{' '}
              Compute Instances. Expand a row to see its tags and snapshots.
              {value &&
                !value.powerActionsEnabled &&
                ' Start, stop and restart are turned off (noderings.allowPowerActions).'}
            </Typography>
          </InfoCard>
        </Grid>
      </Grid>
    </Content>
  );
}
