import { screen } from '@testing-library/react';
import { renderInTestApp } from '@backstage/frontend-test-utils';
import { nodeRingsApiRef, type NodeRingsApi } from '../api';
import { SnapshotsTable } from './SnapshotsTable';
import { MockNodeRingsApi } from '../../dev/mockApi';

const r = (api: Partial<NodeRingsApi>) =>
  renderInTestApp(
    <SnapshotsTable entityRef="component:default/x" vmId="vm-1" />,
    {
      apis: [[nodeRingsApiRef, api as NodeRingsApi]],
    },
  );

describe('SnapshotsTable', () => {
  it('lists snapshots', async () => {
    r(new MockNodeRingsApi());
    expect(await screen.findByText('before-upgrade')).toBeInTheDocument();
    expect(screen.getAllByText('active')).toHaveLength(2);
    expect(screen.getByText('2026-11-20')).toBeInTheDocument();
  });

  it('says when there are none', async () => {
    r({ getSnapshots: async () => ({ items: [] }) });
    expect(await screen.findByText('No snapshots.')).toBeInTheDocument();
  });

  it('shows errors', async () => {
    r({
      getSnapshots: async () => {
        throw new Error('not owned');
      },
    });
    expect((await screen.findAllByText(/not owned/))[0]).toBeInTheDocument();
  });
});
