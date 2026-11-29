import { randomUUID } from 'node:crypto';
import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { InputError } from '@backstage/errors';
import { parseEntityRef } from '@backstage/catalog-model';
import { backstageTagForEntity } from '@noderings/backstage-plugin-noderings-common';
import { OperationStatus } from 'noderings';
import { clientOf, type NodeRingsActionOptions } from '../config';
import { examples } from './createVm.examples';

const HOSTNAME = /^(?=.{1,63}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const DISTRO = /^DISTRO_[A-Z0-9_]+$/;

/** Virtual machines created per task, to enforce `scaffolder.maxVmsPerTask`. */
const createdPerTask = new Map<string, number>();

/**
 * Creates the `noderings:vm:create` action. It orders a billed NodeRings server.
 *
 * @public
 */
export function createNodeRingsVmCreateAction(options: NodeRingsActionOptions) {
  const getClient = clientOf(options);
  const cfg = options.config;
  return createTemplateAction({
    id: 'noderings:vm:create',
    description:
      'Orders a NodeRings virtual machine (Compute Instance). This spends money: the server is billed from the moment it is created, and usage-billed (hourly) plans need prepaid credit. Optionally tags it for a catalog entity and waits until it runs.',
    examples,
    supportsDryRun: true,
    schema: {
      input: {
        hostname: z =>
          z
            .string()
            .regex(
              HOSTNAME,
              'an RFC 1123 label: a-z, 0-9 and -, 1 to 63 characters',
            )
            .describe('Hostname of the server (RFC 1123 label)'),
        planId: z =>
          z.string().min(1).describe('NodeRings marketplace plan id'),
        regionId: z => z.string().min(1).describe('Region id of the plan'),
        distro: z =>
          z
            .string()
            .regex(DISTRO, 'a distro such as DISTRO_UBUNTU_24_04')
            .describe('Operating system, for example DISTRO_UBUNTU_24_04'),
        sshKeyIds: z =>
          z
            .array(z.string().min(1))
            .min(1)
            .describe('NodeRings SSH key ids to install'),
        tags: z =>
          z
            .array(z.string().min(1).max(63))
            .max(20)
            .optional()
            .describe('Extra NodeRings tags'),
        entityRef: z =>
          z
            .string()
            .optional()
            .describe(
              'Catalog entity the server belongs to; adds the tag backstage-<namespace>-<kind>-<name>',
            ),
        waitForStart: z =>
          z
            .boolean()
            .default(true)
            .describe('Wait until the server is running'),
        waitTimeoutMinutes: z =>
          z
            .number()
            .int()
            .min(1)
            .max(30)
            .default(15)
            .describe('How long to wait, in minutes'),
      },
      output: {
        vmId: z => z.string().describe('Id of the virtual machine'),
        hostname: z => z.string(),
        ipv4: z => z.string().optional(),
        ipv6: z => z.string().optional(),
        status: z => z.string(),
        tag: z =>
          z
            .string()
            .optional()
            .describe('The backstage-… tag, if entityRef was given'),
      },
    },
    async handler(ctx) {
      const input = ctx.input;
      if (!cfg.allowCreate) {
        throw new InputError(
          'noderings:vm:create is disabled (noderings.scaffolder.allowCreate)',
        );
      }
      if (!HOSTNAME.test(input.hostname)) {
        throw new InputError(
          `Invalid hostname ${JSON.stringify(input.hostname)}`,
        );
      }
      if (!DISTRO.test(input.distro)) {
        throw new InputError(`Invalid distro ${JSON.stringify(input.distro)}`);
      }
      if (!input.sshKeyIds?.length) {
        throw new InputError('At least one SSH key id is required');
      }
      if (
        cfg.allowedPlanIds.length &&
        !cfg.allowedPlanIds.includes(input.planId)
      ) {
        throw new InputError(
          `Plan ${input.planId} is not in noderings.scaffolder.allowedPlanIds`,
        );
      }
      if (
        cfg.allowedRegionIds.length &&
        !cfg.allowedRegionIds.includes(input.regionId)
      ) {
        throw new InputError(
          `Region ${input.regionId} is not in noderings.scaffolder.allowedRegionIds`,
        );
      }
      let tag: string | undefined;
      if (input.entityRef) {
        let ref;
        try {
          ref = parseEntityRef(input.entityRef, {
            defaultKind: 'resource',
            defaultNamespace: 'default',
          });
        } catch (e) {
          throw new InputError(`Invalid entityRef: ${(e as Error).message}`);
        }
        tag = backstageTagForEntity(ref);
      }
      const tags = [...new Set([...(input.tags ?? []), ...(tag ? [tag] : [])])];

      const client = getClient();
      if (ctx.isDryRun) {
        const plan = await client.marketplace.getMarketplacePlan(input.planId);
        ctx.logger.info(
          `Dry run: would order ${input.hostname} on plan ${
            plan.planCode ?? input.planId
          } (${plan.organizationName ?? 'provider'}, ${
            plan.regionCity ?? input.regionId
          }) with tags ${tags.join(', ') || 'none'}`,
        );
        ctx.output('vmId', 'dry-run');
        ctx.output('hostname', input.hostname);
        ctx.output('status', 'DRY_RUN');
        if (tag) ctx.output('tag', tag);
        return;
      }

      const stepKey = `noderings.vm.create.v1.${ctx.step?.id ?? 'step'}.${
        input.hostname
      }`;
      // The idempotency key is stored before the order is sent, so a retried task
      // (or a crash between ordering and storing the result) never orders a second server.
      const idempotencyKey = await ctx.checkpoint({
        key: `${stepKey}.idempotency-key`,
        fn: async () => randomUUID(),
      });
      const created = await ctx.checkpoint({
        key: stepKey,
        fn: async () => {
          const taskId = ctx.task?.id ?? 'unknown';
          const count = createdPerTask.get(taskId) ?? 0;
          if (count >= cfg.maxVmsPerTask) {
            throw new InputError(
              `This task already created ${count} virtual machine(s); noderings.scaffolder.maxVmsPerTask is ${cfg.maxVmsPerTask}`,
            );
          }
          ctx.logger.info(
            `Ordering NodeRings virtual machine ${input.hostname}`,
          );
          const res = await client.virtualMachine.createVirtualMachine({
            hostname: input.hostname,
            planId: input.planId,
            regionId: input.regionId,
            distro: input.distro,
            sshKeyIds: input.sshKeyIds,
            tags,
            idempotencyKey,
          });
          createdPerTask.set(taskId, count + 1);
          const vm = res.virtualMachine;
          if (!vm?.id)
            throw new Error('NodeRings did not return a virtual machine id');
          return {
            id: vm.id,
            hostname: vm.hostname ?? input.hostname,
            status: vm.operationStatus ?? '',
            ipv4: vm.ipv4 ?? '',
            ipv6: vm.ipv6 ?? '',
          };
        },
      });

      let { status, ipv4, ipv6, hostname } = created;
      if (input.waitForStart !== false) {
        const minutes = input.waitTimeoutMinutes ?? 15;
        ctx.logger.info(
          `Waiting up to ${minutes} minutes for ${hostname} to start`,
        );
        const vm = await client.waitForVirtualMachineStatus(
          created.id,
          OperationStatus.STARTED,
          {
            timeout: minutes * 60_000,
            interval: 10_000,
            signal: ctx.signal,
          },
        );
        status = vm.operationStatus ?? status;
        ipv4 = vm.ipv4 ?? ipv4;
        ipv6 = vm.ipv6 ?? ipv6;
        hostname = vm.hostname ?? hostname;
      }
      ctx.logger.info(
        `Virtual machine ${hostname} (${created.id}) is ${status}${
          ipv4 ? ` at ${ipv4}` : ''
        }`,
      );
      ctx.output('vmId', created.id);
      ctx.output('hostname', hostname);
      if (ipv4) ctx.output('ipv4', ipv4);
      if (ipv6) ctx.output('ipv6', ipv6);
      ctx.output('status', status);
      if (tag) ctx.output('tag', tag);
    },
  });
}
