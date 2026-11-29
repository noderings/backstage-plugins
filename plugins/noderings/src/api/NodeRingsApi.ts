import {
  createApiRef,
  type DiscoveryApi,
  type FetchApi,
} from '@backstage/frontend-plugin-api';
import { ResponseError } from '@backstage/errors';
import type {
  DnsRecordsResponse,
  EntityVirtualMachinesResponse,
  PowerAction,
  SnapshotsResponse,
  VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';

/**
 * Client of the NodeRings backend plugin. The browser never talks to the
 * NodeRings API directly; the backend holds the token.
 *
 * @public
 */
export interface NodeRingsApi {
  getEntityVirtualMachines(
    entityRef: string,
    options?: { refresh?: boolean },
  ): Promise<EntityVirtualMachinesResponse>;
  getSnapshots(entityRef: string, vmId: string): Promise<SnapshotsResponse>;
  power(
    entityRef: string,
    vmId: string,
    action: PowerAction,
  ): Promise<VirtualMachineSummary>;
  getEntityDnsRecords(entityRef: string): Promise<DnsRecordsResponse>;
}

/**
 * Reference to the {@link NodeRingsApi}.
 *
 * @public
 */
export const nodeRingsApiRef = createApiRef<NodeRingsApi>().with({
  id: 'plugin.noderings.api',
  pluginId: 'noderings',
});

/**
 * The default {@link NodeRingsApi}: calls `/api/noderings` through the
 * Backstage `fetchApi`, which adds the user's Backstage token.
 *
 * @public
 */
export class NodeRingsClient implements NodeRingsApi {
  readonly #discoveryApi: DiscoveryApi;
  readonly #fetchApi: FetchApi;

  constructor(options: { discoveryApi: DiscoveryApi; fetchApi: FetchApi }) {
    this.#discoveryApi = options.discoveryApi;
    this.#fetchApi = options.fetchApi;
  }

  async #call<T>(path: string, init?: RequestInit): Promise<T> {
    const base = await this.#discoveryApi.getBaseUrl('noderings');
    const res = await this.#fetchApi.fetch(`${base}${path}`, init);
    if (!res.ok) throw await ResponseError.fromResponse(res);
    return (await res.json()) as T;
  }

  getEntityVirtualMachines(
    entityRef: string,
    options?: { refresh?: boolean },
  ): Promise<EntityVirtualMachinesResponse> {
    const q = new URLSearchParams({ entityRef });
    if (options?.refresh) q.set('refresh', 'true');
    return this.#call(`/entity/virtual-machines?${q}`);
  }

  getSnapshots(entityRef: string, vmId: string): Promise<SnapshotsResponse> {
    const q = new URLSearchParams({ entityRef });
    return this.#call(
      `/virtual-machines/${encodeURIComponent(vmId)}/snapshots?${q}`,
    );
  }

  power(
    entityRef: string,
    vmId: string,
    action: PowerAction,
  ): Promise<VirtualMachineSummary> {
    return this.#call(`/virtual-machines/${encodeURIComponent(vmId)}/power`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityRef, action }),
    });
  }

  getEntityDnsRecords(entityRef: string): Promise<DnsRecordsResponse> {
    const q = new URLSearchParams({ entityRef });
    return this.#call(`/entity/dns-records?${q}`);
  }
}
