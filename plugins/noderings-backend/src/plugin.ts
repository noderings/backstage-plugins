import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import { nodeRingsPermissions } from '@noderings/backstage-plugin-noderings-common';
import { createRouter } from './router';
import { nodeRingsServiceRef } from './service/NodeRingsService';

/**
 * The NodeRings backend plugin: serves the NodeRings virtual machines and DNS
 * records of catalog entities under `/api/noderings`.
 *
 * @public
 */
export const nodeRingsPlugin = createBackendPlugin({
  pluginId: 'noderings',
  register(env) {
    env.registerInit({
      deps: {
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
        permissions: coreServices.permissions,
        permissionsRegistry: coreServices.permissionsRegistry,
        auditor: coreServices.auditor,
        catalog: catalogServiceRef,
        nodeRings: nodeRingsServiceRef,
      },
      async init({
        httpAuth,
        httpRouter,
        logger,
        permissions,
        permissionsRegistry,
        auditor,
        catalog,
        nodeRings,
      }) {
        permissionsRegistry.addPermissions(nodeRingsPermissions);
        httpRouter.use(
          await createRouter({
            httpAuth,
            permissions,
            catalog,
            logger,
            auditor,
            nodeRings,
          }),
        );
        httpRouter.addAuthPolicy({ path: '/health', allow: 'unauthenticated' });
      },
    });
  },
});
