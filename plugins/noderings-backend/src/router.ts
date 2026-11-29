import {
  AuditorService,
  BackstageCredentials,
  HttpAuthService,
  LoggerService,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { CatalogService } from '@backstage/plugin-catalog-node';
import { parseEntityRef, stringifyEntityRef } from '@backstage/catalog-model';
import { InputError, NotAllowedError, NotFoundError } from '@backstage/errors';
import {
  AuthorizeResult,
  BasicPermission,
} from '@backstage/plugin-permission-common';
import {
  nodeRingsDnsReadPermission,
  nodeRingsVirtualMachinePowerPermission,
  nodeRingsVirtualMachineReadPermission,
  readNodeRingsAnnotations,
  type DnsRecordsResponse,
  type EntityVirtualMachinesResponse,
  type HealthResponse,
  type SnapshotsResponse,
} from '@noderings/backstage-plugin-noderings-common';
import express from 'express';
import Router from 'express-promise-router';
import { z } from 'zod/v3';
import { mapNodeRingsError } from './service/errors';
import type { NodeRingsService } from './service/NodeRingsService';

/** Options of {@link createRouter}. */
export interface RouterOptions {
  httpAuth: HttpAuthService;
  permissions: PermissionsService;
  catalog: CatalogService;
  logger: LoggerService;
  auditor?: AuditorService;
  nodeRings: NodeRingsService;
}

const entityRefQuery = z.object({
  entityRef: z.string().min(1).max(512),
  refresh: z.enum(['true', 'false']).optional(),
});
const vmIdParam = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);
const powerBody = z.object({
  entityRef: z.string().min(1).max(512),
  action: z.enum(['start', 'stop', 'restart']),
});

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success)
    throw new InputError(
      r.error.issues
        .map(i => `${i.path.join('.') || 'input'}: ${i.message}`)
        .join('; '),
    );
  return r.data;
}

function normalizeEntityRef(ref: string): string {
  try {
    return stringifyEntityRef(parseEntityRef(ref));
  } catch (e) {
    throw new InputError(`Invalid entityRef: ${(e as Error).message}`);
  }
}

export async function createRouter(
  options: RouterOptions,
): Promise<express.Router> {
  const { httpAuth, permissions, catalog, logger, auditor, nodeRings } =
    options;
  const router = Router();
  router.use(express.json({ limit: '16kb' }));

  async function authorize(
    credentials: BackstageCredentials,
    permission: BasicPermission,
  ) {
    const [decision] = await permissions.authorize([{ permission }], {
      credentials,
    });
    if (decision.result !== AuthorizeResult.ALLOW) {
      throw new NotAllowedError(`Not allowed: ${permission.name}`);
    }
  }

  async function resolveEntity(
    credentials: BackstageCredentials,
    entityRef: string,
  ) {
    const ref = normalizeEntityRef(entityRef);
    const entity = await catalog.getEntityByRef(ref, { credentials });
    if (!entity) throw new NotFoundError(`Entity ${ref} not found`);
    return { ref, annotations: readNodeRingsAnnotations(entity) };
  }

  router.get('/health', async (_req, res) => {
    // Unauthenticated: report only whether the token works, not whose it is.
    const { ok } = await nodeRings.health();
    const body: HealthResponse = { ok };
    res.status(ok ? 200 : 503).json(body);
  });

  router.get('/entity/virtual-machines', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const q = parse(entityRefQuery, req.query);
    await authorize(credentials, nodeRingsVirtualMachineReadPermission);
    const { annotations } = await resolveEntity(credentials, q.entityRef);
    const items = await nodeRings.listVirtualMachines(annotations, {
      refresh: q.refresh === 'true',
    });
    const body: EntityVirtualMachinesResponse = {
      items,
      powerActionsEnabled: nodeRings.powerActionsEnabled,
    };
    res.json(body);
  });

  router.get('/virtual-machines/:id', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const q = parse(entityRefQuery, req.query);
    const id = parse(vmIdParam, req.params.id);
    await authorize(credentials, nodeRingsVirtualMachineReadPermission);
    const { annotations } = await resolveEntity(credentials, q.entityRef);
    res.json(await nodeRings.getOwnedVirtualMachine(annotations, id));
  });

  router.get('/virtual-machines/:id/snapshots', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const q = parse(entityRefQuery, req.query);
    const id = parse(vmIdParam, req.params.id);
    await authorize(credentials, nodeRingsVirtualMachineReadPermission);
    const { annotations } = await resolveEntity(credentials, q.entityRef);
    await nodeRings.getOwnedVirtualMachine(annotations, id);
    const body: SnapshotsResponse = {
      items: await nodeRings.listSnapshots(id),
    };
    res.json(body);
  });

  router.post('/virtual-machines/:id/power', async (req, res) => {
    if (!nodeRings.powerActionsEnabled) {
      throw new NotFoundError('Power actions are disabled');
    }
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const id = parse(vmIdParam, req.params.id);
    const body = parse(powerBody, req.body);
    await authorize(credentials, nodeRingsVirtualMachinePowerPermission);
    const { ref, annotations } = await resolveEntity(
      credentials,
      body.entityRef,
    );
    const meta = { vmId: id, action: body.action, entityRef: ref };
    const event = await auditor?.createEvent({
      eventId: 'virtual-machine-power',
      severityLevel: 'medium',
      request: req,
      meta,
    });
    logger.info(
      `NodeRings power action ${body.action} on ${id} for ${ref} by ${credentials.principal.userEntityRef}`,
    );
    try {
      const vm = await nodeRings.power(annotations, id, body.action);
      await event?.success({ meta });
      res.json(vm);
    } catch (e) {
      await event?.fail({ meta, error: e as Error });
      throw e;
    }
  });

  router.get('/entity/dns-records', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    const q = parse(entityRefQuery, req.query);
    await authorize(credentials, nodeRingsDnsReadPermission);
    const { annotations } = await resolveEntity(credentials, q.entityRef);
    if (!annotations.dnsZoneId) {
      throw new NotFoundError(
        'The entity has no noderings.com/dns-zone-id annotation',
      );
    }
    const body: DnsRecordsResponse = {
      zoneId: annotations.dnsZoneId,
      items: await nodeRings.listDnsRecords(annotations.dnsZoneId),
    };
    res.json(body);
  });

  // Turn NodeRings SDK errors into short, safe answers; everything else goes to
  // the default Backstage error handler.
  router.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      const mapped = mapNodeRingsError(err);
      if (!mapped) {
        next(err);
        return;
      }
      logger.warn(
        `NodeRings request ${req.method} ${req.path} failed: ${
          (err as Error).name
        } -> ${mapped.status}`,
      );
      if (mapped.retryAfterSeconds) {
        res.setHeader('Retry-After', String(mapped.retryAfterSeconds));
      }
      res.status(mapped.status).json({
        error: { name: mapped.name, message: mapped.message },
        request: { method: req.method, url: req.originalUrl },
        response: { statusCode: mapped.status },
      });
    },
  );

  return router;
}
