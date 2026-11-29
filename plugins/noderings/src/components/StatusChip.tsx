import {
  StatusAborted,
  StatusError,
  StatusOK,
  StatusPending,
  StatusWarning,
} from '@backstage/core-components';
import { vmStatusLabel } from '@noderings/backstage-plugin-noderings-common';

/**
 * The status of a NodeRings virtual machine with a colored indicator.
 *
 * @public
 */
export function StatusChip(props: { status: string }) {
  const label = vmStatusLabel(props.status);
  switch (props.status) {
    case 'OPERATION_STATUS_STARTED':
    case 'OPERATION_STATUS_RESTARTED':
      return <StatusOK>{label}</StatusOK>;
    case 'OPERATION_STATUS_STOPPED':
      return <StatusAborted>{label}</StatusAborted>;
    case 'OPERATION_STATUS_CREATED':
    case 'OPERATION_STATUS_REINSTALLING':
      return <StatusPending>{label}</StatusPending>;
    case 'OPERATION_STATUS_DELETED':
      return <StatusError>{label}</StatusError>;
    default:
      return <StatusWarning>{label}</StatusWarning>;
  }
}
