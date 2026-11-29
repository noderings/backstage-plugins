import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { mockApis, renderInTestApp } from '@backstage/frontend-test-utils';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import type { Entity } from '@backstage/catalog-model';
import { SWRConfig } from 'swr';
import { nodeRingsApiRef, type NodeRingsApi } from '../api';
import { MockNodeRingsApi } from '../../dev/mockApi';
import { VirtualMachinesCard } from './VirtualMachinesCard';
import { VirtualMachinesContent } from './VirtualMachinesContent';
import { StatusChip } from './StatusChip';
import { TagChips } from './TagChips';

const entity: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'example-website',
    annotations: { 'noderings.com/vm-tag': 'example-website' },
  },
  spec: { type: 'website', owner: 'guests' },
};

function render(
  el: JSX.Element,
  api: Partial<NodeRingsApi>,
  opts: { allow?: boolean; e?: Entity } = {},
) {
  return renderInTestApp(
    <SWRConfig value={{ provider: () => new Map() }}>
      <EntityProvider entity={opts.e ?? entity}>{el}</EntityProvider>
    </SWRConfig>,
    {
      apis: [
        [nodeRingsApiRef, api as NodeRingsApi],
        mockApis.permission({
          authorize:
            opts.allow === false ? AuthorizeResult.DENY : AuthorizeResult.ALLOW,
        }),
      ],
    },
  );
}

describe('VirtualMachinesCard', () => {
  it('shows servers with status counts', async () => {
    render(<VirtualMachinesCard />, new MockNodeRingsApi());
    expect(await screen.findByText('web-1')).toBeInTheDocument();
    expect(screen.getByText('db-1')).toBeInTheDocument();
    expect(screen.getByText('2 Running, 1 Stopped')).toBeInTheDocument();
    expect(screen.getByText('203.0.113.10')).toBeInTheDocument();
    expect(screen.getByText('Ashburn, US')).toBeInTheDocument();
  });

  it('shows a loading state', async () => {
    render(<VirtualMachinesCard />, {
      getEntityVirtualMachines: () => new Promise(() => {}),
    });
    expect(await screen.findByTestId('progress')).toBeInTheDocument();
  });

  it('shows the annotation hint when empty', async () => {
    render(<VirtualMachinesCard />, {
      getEntityVirtualMachines: async () => ({
        items: [],
        powerActionsEnabled: false,
      }),
    });
    expect(
      await screen.findByText('No NodeRings servers found'),
    ).toBeInTheDocument();
  });

  it('shows errors', async () => {
    render(<VirtualMachinesCard />, {
      getEntityVirtualMachines: async () => {
        throw new Error('NodeRings token invalid or lacks permission');
      },
    });
    expect(
      (
        await screen.findAllByText(
          /NodeRings token invalid or lacks permission/,
        )
      )[0],
    ).toBeInTheDocument();
  });

  it('refreshes with refresh=true', async () => {
    const api = new MockNodeRingsApi();
    const spy = jest.spyOn(api, 'getEntityVirtualMachines');
    render(<VirtualMachinesCard />, api);
    await screen.findByText('web-1');
    fireEvent.click(screen.getByLabelText('Refresh'));
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(
        'component:default/example-website',
        {
          refresh: true,
        },
      ),
    );
  });
});

describe('VirtualMachinesContent', () => {
  it('shows details and power buttons when enabled and allowed', async () => {
    render(
      <VirtualMachinesContent />,
      new MockNodeRingsApi({ powerActionsEnabled: true }),
    );
    expect(await screen.findByText('web-1')).toBeInTheDocument();
    expect(screen.getByText('SC-GC-2C-4G-80')).toBeInTheDocument();
    expect(screen.getByText('2 vCPU / 4 GB RAM · hourly')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Stop' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Start' })).toHaveLength(1);
  });

  it('hides power buttons without permission', async () => {
    render(
      <VirtualMachinesContent />,
      new MockNodeRingsApi({ powerActionsEnabled: true }),
      {
        allow: false,
      },
    );
    await screen.findByText('web-1');
    expect(
      screen.queryByRole('button', { name: 'Stop' }),
    ).not.toBeInTheDocument();
  });

  it('hides power buttons when the backend disables them', async () => {
    render(
      <VirtualMachinesContent />,
      new MockNodeRingsApi({ powerActionsEnabled: false }),
    );
    await screen.findByText('web-1');
    expect(
      screen.queryByRole('button', { name: 'Stop' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/turned off/)).toBeInTheDocument();
  });

  it('asks for confirmation naming the VM before a power action', async () => {
    const api = new MockNodeRingsApi({ powerActionsEnabled: true });
    const power = jest.spyOn(api, 'power');
    render(<VirtualMachinesContent />, api);
    await screen.findByText('web-1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Stop' })[0]);
    expect(power).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading').textContent).toMatch(
      /^Stop web-[12]\?$/,
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(power).not.toHaveBeenCalled();
  });

  it('runs the power action after confirming', async () => {
    const api = new MockNodeRingsApi({ powerActionsEnabled: true });
    const power = jest.spyOn(api, 'power');
    render(<VirtualMachinesContent />, api);
    await screen.findByText('web-1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Start' })[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Start db-1/ }));
    await waitFor(() =>
      expect(power).toHaveBeenCalledWith(
        'component:default/example-website',
        '0b6f4c1e-1d2a-4c55-9a51-6f0d3a1e2b03',
        'start',
      ),
    );
  });

  it('shows the power error in the dialog', async () => {
    const api = new MockNodeRingsApi({ powerActionsEnabled: true });
    jest.spyOn(api, 'power').mockRejectedValue(new Error('busy'));
    render(<VirtualMachinesContent />, api);
    await screen.findByText('web-1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Start' })[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Start db-1/ }));
    expect(await within(dialog).findByText('busy')).toBeInTheDocument();
  });

  it('shows DNS records when the zone annotation is set', async () => {
    render(<VirtualMachinesContent />, new MockNodeRingsApi(), {
      e: {
        ...entity,
        metadata: {
          ...entity.metadata,
          annotations: {
            'noderings.com/vm-tag': 'example-website',
            'noderings.com/dns-zone-id': 'zone-1',
          },
        },
      },
    });
    expect(await screen.findByText('DNS records')).toBeInTheDocument();
    expect(await screen.findByText('v=spf1 -all')).toBeInTheDocument();
  });

  it('shows the annotation hint and error with retry', async () => {
    let fail = true;
    render(<VirtualMachinesContent />, {
      getEntityVirtualMachines: async () => {
        if (fail) {
          fail = false;
          throw new Error('unreachable');
        }
        return { items: [], powerActionsEnabled: false };
      },
    });
    expect((await screen.findAllByText(/unreachable/))[0]).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('No NodeRings servers found'),
    ).toBeInTheDocument();
  });
});

describe('StatusChip', () => {
  it.each([
    ['OPERATION_STATUS_STARTED', 'Running'],
    ['OPERATION_STATUS_STOPPED', 'Stopped'],
    ['OPERATION_STATUS_CREATED', 'Created'],
    ['OPERATION_STATUS_DELETED', 'Deleted'],
    ['OPERATION_STATUS_FOO', 'foo'],
  ])('%s', async (status, label) => {
    await renderInTestApp(<StatusChip status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('TagChips', () => {
  it('shows a dash without tags and the full tag on hover', async () => {
    const long = 'backstage-default-resource-a-rather-long-server-name';
    const { rerender } = await renderInTestApp(<TagChips tags={[]} />);
    expect(screen.getByText('–')).toBeInTheDocument();
    rerender(<TagChips tags={[long]} maxWidth={120} />);
    const chip = screen.getByText(long);
    fireEvent.mouseOver(chip);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(long);
  });
});
