import {
  ApiBlueprint,
  createFrontendPlugin,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/frontend-plugin-api';
import {
  EntityCardBlueprint,
  EntityContentBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import type { FilterPredicate } from '@backstage/filter-predicates';
import { NodeRingsClient, nodeRingsApiRef } from './api';

/**
 * Entity predicate: the entity has `noderings.com/vm-tag` or `noderings.com/vm-ids`.
 *
 * @public
 */
export const nodeRingsEntityFilter: FilterPredicate = {
  $any: [
    { 'metadata.annotations.noderings.com/vm-tag': { $exists: true } },
    { 'metadata.annotations.noderings.com/vm-ids': { $exists: true } },
  ],
};

/** The NodeRings API client. */
export const nodeRingsApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: nodeRingsApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new NodeRingsClient({ discoveryApi, fetchApi }),
    }),
});

/** Entity card "NodeRings servers". */
export const nodeRingsEntityCard = EntityCardBlueprint.make({
  name: 'virtual-machines',
  params: {
    filter: nodeRingsEntityFilter,
    loader: () =>
      import('./components/VirtualMachinesCard').then(m => (
        <m.VirtualMachinesCard />
      )),
  },
});

/** Entity tab "NodeRings". */
export const nodeRingsEntityContent = EntityContentBlueprint.make({
  name: 'virtual-machines',
  params: {
    path: 'noderings',
    title: 'NodeRings',
    filter: nodeRingsEntityFilter,
    loader: () =>
      import('./components/VirtualMachinesContent').then(m => (
        <m.VirtualMachinesContent />
      )),
  },
});

/**
 * The NodeRings frontend plugin (new frontend system). Needs the
 * `@noderings/backstage-plugin-noderings-backend` backend plugin.
 *
 * @public
 */
export const nodeRingsPlugin = createFrontendPlugin({
  pluginId: 'noderings',
  title: 'NodeRings',
  info: { packageJson: () => import('../package.json') },
  extensions: [nodeRingsApi, nodeRingsEntityCard, nodeRingsEntityContent],
});
