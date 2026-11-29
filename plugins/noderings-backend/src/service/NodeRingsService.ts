import {
  CacheService,
  coreServices,
  createServiceFactory,
  createServiceRef,
  LoggerService,
  RootConfigService,
} from '@backstage/backend-plugin-api';
import { NotFoundError } from '@backstage/errors';
import { NodeRings, OperationStatus, type ClientOptions } from 'noderings';
import {
  type DnsRecordSummary,
  type NodeRingsEntityAnnotations,
  type PowerAction,
  type SnapshotSummary,
  type VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';
import { NodeRingsNotConfiguredError } from './errors';
import { type NodeRingsBackendConfig, readBackendConfig } from './config';
import {
  toDnsRecordSummary,
  toSnapshotSummary,
  toVirtualMachineSummary,
} from './mappers';
import { version } from '../../package.json';

const HEALTH_TTL_MS = 5 * 60 * 1000;
const MAX_VMS = 5000;
const MAX_DNS_RECORDS = 5000;

/**
 * Talks to the NodeRings API on behalf of the backend plugin, with caching.
 *
 * @public
 */
export interface NodeRingsService {
  /** True when a token is configured. */
  readonly configured: boolean;
  /** True when `noderings.allowPowerActions` is on. */
  readonly powerActionsEnabled: boolean;
  /** The VMs that match the entity's tag or id list (cached). */
  listVirtualMachines(
    annotations: NodeRingsEntityAnnotations,
    options?: { refresh?: boolean },
  ): Promise<VirtualMachineSummary[]>;
  /** One VM, only when it belongs to the entity; NotFoundError otherwise. */
  getOwnedVirtualMachine(
    annotations: NodeRingsEntityAnnotations,
    vmId: string,
  ): Promise<VirtualMachineSummary>;
  listSnapshots(vmId: string): Promise<SnapshotSummary[]>;
  power(
    annotations: NodeRingsEntityAnnotations,
    vmId: string,
    action: PowerAction,
  ): Promise<VirtualMachineSummary>;
  listDnsRecords(zoneId: string): Promise<DnsRecordSummary[]>;
  health(): Promise<{ ok: boolean; organizationName?: string }>;
}

/** Options of {@link DefaultNodeRingsService}. */
export interface DefaultNodeRingsServiceOptions {
  config: NodeRingsBackendConfig;
  logger: LoggerService;
  cache: CacheService;
  /** Extra SDK client options, for example a `fetch` for tests. */
  clientOptions?: Partial<ClientOptions>;
}

/** Builds the cache key of an entity's VM list. */
export function vmListCacheKey(a: NodeRingsEntityAnnotations): string {
  const ids = [...a.vmIds].sort().join(',');
  return `vms:tag=${a.vmTag ?? ''}:ids=${ids}`;
}

function matches(
  vm: VirtualMachineSummary,
  a: NodeRingsEntityAnnotations,
): boolean {
  if (a.vmTag && vm.tags.includes(a.vmTag)) return true;
  return a.vmIds.includes(vm.id);
}

/**
 * The default {@link NodeRingsService}, using the official `noderings` SDK.
 *
 * @public
 */
export class DefaultNodeRingsService implements NodeRingsService {
  readonly #config: NodeRingsBackendConfig;
  readonly #logger: LoggerService;
  readonly #cache: CacheService;
  readonly #client?: NodeRings;

  constructor(options: DefaultNodeRingsServiceOptions) {
    this.#config = options.config;
    this.#logger = options.logger;
    this.#cache = options.cache;
    if (options.config.token) {
      this.#client = new NodeRings({
        token: options.config.token,
        organizationId: options.config.organizationId,
        baseURL: options.config.baseUrl,
        userAgent: `backstage-plugin-noderings/${version}`,
        onRequest: info => {
          this.#logger.debug(
            `NodeRings ${info.method} ${info.path} -> ${info.status} in ${info.durationMs}ms (attempt ${info.attempt})`,
          );
        },
        ...options.clientOptions,
      });
    } else {
      this.#logger.warn(
        'noderings.token is not set; the NodeRings plugin answers 503 until it is configured',
      );
    }
  }

  get configured(): boolean {
    return Boolean(this.#client);
  }

  get powerActionsEnabled(): boolean {
    return this.#config.allowPowerActions;
  }

  #api(): NodeRings {
    if (!this.#client) throw new NodeRingsNotConfiguredError();
    return this.#client;
  }

  async listVirtualMachines(
    annotations: NodeRingsEntityAnnotations,
    options?: { refresh?: boolean },
  ): Promise<VirtualMachineSummary[]> {
    const api = this.#api();
    if (!annotations.vmTag && annotations.vmIds.length === 0) return [];
    const key = vmListCacheKey(annotations);
    if (!options?.refresh) {
      const hit = await this.#cache.get<VirtualMachineSummary[] & any>(key);
      if (hit) return hit as VirtualMachineSummary[];
    }
    const out: VirtualMachineSummary[] = [];
    let seen = 0;
    for await (const vm of api.virtualMachine.listVirtualMachinesAll()) {
      if (++seen > MAX_VMS) break;
      const s = toVirtualMachineSummary(vm);
      if (s.status === OperationStatus.DELETED) continue;
      if (matches(s, annotations)) out.push(s);
    }
    out.sort((a, b) => a.hostname.localeCompare(b.hostname));
    await this.#cache.set(key, out as any, {
      ttl: this.#config.cacheTtlSeconds * 1000,
    });
    return out;
  }

  async getOwnedVirtualMachine(
    annotations: NodeRingsEntityAnnotations,
    vmId: string,
  ): Promise<VirtualMachineSummary> {
    const vms = await this.listVirtualMachines(annotations);
    const vm = vms.find(v => v.id === vmId);
    if (!vm) {
      throw new NotFoundError(
        `Virtual machine ${vmId} does not belong to this entity`,
      );
    }
    return vm;
  }

  async listSnapshots(vmId: string): Promise<SnapshotSummary[]> {
    const res = await this.#api().snapshot.listSnapshots(vmId, {
      pageSize: 100,
    });
    return (res.snapshots ?? []).map(toSnapshotSummary);
  }

  async power(
    annotations: NodeRingsEntityAnnotations,
    vmId: string,
    action: PowerAction,
  ): Promise<VirtualMachineSummary> {
    const api = this.#api();
    await this.getOwnedVirtualMachine(annotations, vmId);
    let vm;
    if (action === 'start')
      vm = await api.virtualMachine.startVirtualMachine(vmId);
    else if (action === 'stop')
      vm = await api.virtualMachine.stopVirtualMachine(vmId);
    else vm = await api.virtualMachine.restartVirtualMachine(vmId);
    await this.#cache.delete(vmListCacheKey(annotations));
    return toVirtualMachineSummary(vm);
  }

  async listDnsRecords(zoneId: string): Promise<DnsRecordSummary[]> {
    const api = this.#api();
    const out: DnsRecordSummary[] = [];
    // The API accepts at most 100 records per page.
    const pageSize = 100;
    for (let page = 0; out.length < MAX_DNS_RECORDS; page++) {
      const res = await api.dnsRecord.listDnsRecords(zoneId, {
        page,
        pageSize,
      });
      const records = res.records ?? [];
      out.push(...records.map(toDnsRecordSummary));
      const total = Number(res.totalCount ?? 0);
      if (records.length < pageSize || (total > 0 && out.length >= total))
        break;
    }
    return out;
  }

  async health(): Promise<{ ok: boolean; organizationName?: string }> {
    if (!this.#client) return { ok: false };
    const cached = await this.#cache.get<{
      ok: boolean;
      organizationName?: string;
    }>('health');
    if (cached) return cached;
    let result: { ok: boolean; organizationName?: string };
    try {
      const res = await this.#client.organization.getOrganization();
      result = { ok: true, organizationName: res.organization?.name };
    } catch (e) {
      this.#logger.warn(`NodeRings health check failed: ${(e as Error).name}`);
      result = { ok: false };
    }
    await this.#cache.set('health', result, { ttl: HEALTH_TTL_MS });
    return result;
  }
}

/**
 * Service ref of {@link NodeRingsService}. Replace it to change how the
 * plugin talks to NodeRings (tests do this).
 *
 * @public
 */
export const nodeRingsServiceRef = createServiceRef<NodeRingsService>({
  id: 'noderings.client',
  defaultFactory: async service =>
    createServiceFactory({
      service,
      deps: {
        config: coreServices.rootConfig,
        logger: coreServices.logger,
        cache: coreServices.cache,
      },
      factory: ({
        config,
        logger,
        cache,
      }: {
        config: RootConfigService;
        logger: LoggerService;
        cache: CacheService;
      }) =>
        new DefaultNodeRingsService({
          config: readBackendConfig(config),
          logger,
          cache,
        }),
    }),
});
