import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { createBackendPlugin } from '@backstage/backend-plugin-api';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';
import { nodeRingsScaffolderModule } from './module';
import { readScaffolderConfig } from './config';

async function registeredActions(data: object) {
  const ids: string[] = [];
  const fakeScaffolder = createBackendPlugin({
    pluginId: 'scaffolder',
    register(env) {
      env.registerExtensionPoint(scaffolderActionsExtensionPoint, {
        addActions: (...actions: { id: string }[]) => {
          ids.push(...actions.map(a => a.id));
        },
      } as any);
      env.registerInit({ deps: {}, async init() {} });
    },
  });
  await startTestBackend({
    features: [
      fakeScaffolder,
      nodeRingsScaffolderModule,
      mockServices.rootConfig.factory({ data }),
    ],
  });
  return ids;
}

describe('nodeRingsScaffolderModule', () => {
  it('registers create and DNS by default, not delete', async () => {
    expect(await registeredActions({ noderings: { token: 't' } })).toEqual([
      'noderings:vm:create',
      'noderings:dns:record:upsert',
    ]);
  });

  it('registers delete only when allowed, and drops create when disabled', async () => {
    expect(
      await registeredActions({
        noderings: { scaffolder: { allowCreate: false, allowDelete: true } },
      }),
    ).toEqual(['noderings:vm:delete', 'noderings:dns:record:upsert']);
  });

  it('reads config', () => {
    expect(
      readScaffolderConfig(
        mockServices.rootConfig({
          data: {
            noderings: {
              token: 't',
              scaffolder: {
                allowedPlanIds: ['p'],
                allowedRegionIds: ['r'],
                maxVmsPerTask: 3,
              },
            },
          },
        }),
      ),
    ).toMatchObject({
      token: 't',
      allowedPlanIds: ['p'],
      allowedRegionIds: ['r'],
      maxVmsPerTask: 3,
    });
  });
});
