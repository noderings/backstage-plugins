import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';
import { readScaffolderConfig } from './config';
import { createNodeRingsVmCreateAction } from './actions/createVm';
import { createNodeRingsVmDeleteAction } from './actions/deleteVm';
import { createNodeRingsDnsRecordUpsertAction } from './actions/upsertDnsRecord';

/**
 * Registers the NodeRings scaffolder actions: `noderings:vm:create` (unless
 * `noderings.scaffolder.allowCreate` is false), `noderings:vm:delete` (only when
 * `noderings.scaffolder.allowDelete` is true) and `noderings:dns:record:upsert`.
 *
 * @public
 */
export const nodeRingsScaffolderModule = createBackendModule({
  pluginId: 'scaffolder',
  moduleId: 'noderings',
  register({ registerInit }) {
    registerInit({
      deps: {
        scaffolderActions: scaffolderActionsExtensionPoint,
        config: coreServices.rootConfig,
        logger: coreServices.logger,
      },
      async init({ scaffolderActions, config, logger }) {
        const cfg = readScaffolderConfig(config);
        if (!cfg.token) {
          logger.warn(
            'noderings.token is not set; the NodeRings actions fail until it is configured',
          );
        }
        const options = { config: cfg };
        const actions = [];
        if (cfg.allowCreate)
          actions.push(createNodeRingsVmCreateAction(options));
        if (cfg.allowDelete)
          actions.push(createNodeRingsVmDeleteAction(options));
        actions.push(createNodeRingsDnsRecordUpsertAction(options));
        scaffolderActions.addActions(...actions);
      },
    });
  },
});
