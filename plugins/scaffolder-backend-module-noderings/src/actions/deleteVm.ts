import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { InputError } from '@backstage/errors';
import { BACKSTAGE_TAG_PREFIX } from '@noderings/backstage-plugin-noderings-common';
import { clientOf, type NodeRingsActionOptions } from '../config';
import { examples } from './deleteVm.examples';

/**
 * Creates the `noderings:vm:delete` action. Deleting is permanent.
 *
 * @public
 */
export function createNodeRingsVmDeleteAction(options: NodeRingsActionOptions) {
  const getClient = clientOf(options);
  return createTemplateAction({
    id: 'noderings:vm:delete',
    description:
      'Permanently deletes a NodeRings virtual machine that Backstage created (it must carry a backstage-… tag). Its snapshots and backups are deleted with it and its IP addresses are released. If it is the last server on its subscription, the subscription is cancelled with a final usage charge. Cannot be undone.',
    examples,
    supportsDryRun: true,
    schema: {
      input: {
        vmId: z => z.string().min(1).describe('Id of the virtual machine'),
        confirmHostname: z =>
          z
            .string()
            .min(1)
            .describe('Must equal the hostname of the virtual machine'),
      },
      output: {
        deleted: z => z.boolean(),
      },
    },
    async handler(ctx) {
      const { vmId, confirmHostname } = ctx.input;
      const client = getClient();
      const deleted = await ctx.checkpoint({
        key: `noderings.vm.delete.v1.${vmId}`,
        fn: async () => {
          const vm = await client.virtualMachine.getVirtualMachine(vmId);
          if ((vm.hostname ?? '') !== confirmHostname) {
            throw new InputError(
              `confirmHostname ${JSON.stringify(
                confirmHostname,
              )} does not match the hostname of ${vmId}`,
            );
          }
          if (!(vm.tags ?? []).some(t => t.startsWith(BACKSTAGE_TAG_PREFIX))) {
            throw new InputError(
              `Virtual machine ${vmId} has no ${BACKSTAGE_TAG_PREFIX}… tag; only servers created by Backstage can be deleted`,
            );
          }
          if (ctx.isDryRun) {
            ctx.logger.info(
              `Dry run: would delete ${confirmHostname} (${vmId})`,
            );
            return false;
          }
          ctx.logger.info(
            `Deleting NodeRings virtual machine ${confirmHostname} (${vmId})`,
          );
          await client.virtualMachine.deleteVirtualMachine(vmId);
          return true;
        },
      });
      ctx.output('deleted', deleted);
    },
  });
}
