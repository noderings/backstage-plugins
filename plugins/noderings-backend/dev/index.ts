import { createBackend } from '@backstage/backend-defaults';
import { mockServices } from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';

// Standalone dev backend for the NodeRings plugin. Run `yarn start` in this
// directory with NODERINGS_TOKEN set, then:
//
//   curl 'http://localhost:7007/api/noderings/health'
//   curl 'http://localhost:7007/api/noderings/entity/virtual-machines?entityRef=component:default/sample'
//
// Auth and the catalog are mocked; tag your servers "sample" to see them.

const backend = createBackend();

backend.add(mockServices.auth.factory());
backend.add(mockServices.httpAuth.factory());
backend.add(
  catalogServiceMock.factory({
    entities: [
      {
        apiVersion: 'backstage.io/v1alpha1',
        kind: 'Component',
        metadata: {
          name: 'sample',
          annotations: { 'noderings.com/vm-tag': 'sample' },
        },
        spec: { type: 'service', owner: 'guests' },
      },
    ],
  }),
);
backend.add(import('../src'));

backend.start();
