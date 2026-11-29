import { createDevApp } from '@backstage/frontend-dev-utils';
import {
  ApiBlueprint,
  createFrontendModule,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import type { Entity } from '@backstage/catalog-model';
import Grid from '@material-ui/core/Grid';
import plugin, {
  nodeRingsApiRef,
  VirtualMachinesCard,
  VirtualMachinesContent,
} from '../src';
import { permissionApiRef } from '@backstage/plugin-permission-react';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import { MockNodeRingsApi } from './mockApi';

const entity: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'example-website',
    annotations: {
      'noderings.com/vm-tag': 'example-website',
      'noderings.com/dns-zone-id': '7a1c0e2f-0000-4000-8000-000000000001',
    },
  },
  spec: { type: 'website', owner: 'guests', lifecycle: 'production' },
};

// Replaces the real client with mock data, so the dev app runs without a backend.
const devModule = createFrontendModule({
  pluginId: 'noderings',
  extensions: [
    ApiBlueprint.make({
      params: defineParams =>
        defineParams({
          api: nodeRingsApiRef,
          deps: {},
          factory: () => new MockNodeRingsApi({ powerActionsEnabled: true }),
        }),
    }),
    PageBlueprint.make({
      name: 'card',
      params: {
        path: '/noderings/card',
        title: 'NodeRings card',
        loader: async () => (
          <EntityProvider entity={entity}>
            <Grid container style={{ padding: 24 }}>
              <Grid item xs={12} md={8}>
                <VirtualMachinesCard />
              </Grid>
            </Grid>
          </EntityProvider>
        ),
      },
    }),
    PageBlueprint.make({
      name: 'content',
      params: {
        path: '/noderings/content',
        title: 'NodeRings tab',
        loader: async () => (
          <EntityProvider entity={entity}>
            <VirtualMachinesContent />
          </EntityProvider>
        ),
      },
    }),
  ],
});

// The dev app has no permission backend; replace the app's permission API with
// one that allows everything, so the power buttons show.
const devPermissionModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    // The dev app has no permission backend; allow everything so the power buttons show.
    ApiBlueprint.make({
      name: 'permission',
      params: defineParams =>
        defineParams({
          api: permissionApiRef,
          deps: {},
          factory: () => ({
            authorize: async () => ({ result: AuthorizeResult.ALLOW }),
          }),
        }),
    }),
  ],
});

createDevApp({ features: [plugin, devModule, devPermissionModule] });
