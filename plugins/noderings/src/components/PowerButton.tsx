import Button from '@material-ui/core/Button';
import Dialog from '@material-ui/core/Dialog';
import DialogActions from '@material-ui/core/DialogActions';
import DialogContent from '@material-ui/core/DialogContent';
import DialogContentText from '@material-ui/core/DialogContentText';
import DialogTitle from '@material-ui/core/DialogTitle';
import { useApi } from '@backstage/frontend-plugin-api';
import type {
  PowerAction,
  VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';
import { useState } from 'react';
import { nodeRingsApiRef } from '../api';

const LABELS: Record<PowerAction, string> = {
  start: 'Start',
  stop: 'Stop',
  restart: 'Restart',
};

/**
 * A start, stop or restart button that asks for confirmation first.
 *
 * @public
 */
export function PowerButton(props: {
  entityRef: string;
  vm: VirtualMachineSummary;
  action: PowerAction;
  onDone?: () => void;
}) {
  const { entityRef, vm, action, onDone } = props;
  const api = useApi(nodeRingsApiRef);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const label = LABELS[action];

  const confirm = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await api.power(entityRef, vm.id, action);
      setOpen(false);
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color={action === 'stop' ? 'secondary' : 'primary'}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <Dialog open={open} onClose={() => !busy && setOpen(false)}>
        <DialogTitle>
          {label} {vm.hostname}?
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {action === 'stop'
              ? `${vm.hostname} shuts down and stops serving traffic. A stopped server is still billed.`
              : `${label} the NodeRings server ${vm.hostname} (${
                  vm.ipv4 ?? vm.id
                }).`}
          </DialogContentText>
          {error && (
            <DialogContentText color="error">{error}</DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={confirm} color="primary" disabled={busy}>
            {busy ? 'Working…' : `${label} ${vm.hostname}`}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
