import { Config } from '@backstage/config';
import { NodeRings } from 'noderings';
import { version } from '../package.json';

/** The `noderings` config the scaffolder module reads. */
export interface NodeRingsScaffolderConfig {
  token?: string;
  organizationId?: string;
  baseUrl?: string;
  allowCreate: boolean;
  allowDelete: boolean;
  allowedPlanIds: string[];
  allowedRegionIds: string[];
  maxVmsPerTask: number;
}

/** Reads `noderings.*` for the scaffolder module. */
export function readScaffolderConfig(
  config: Config,
): NodeRingsScaffolderConfig {
  const c = config.getOptionalConfig('noderings');
  const s = c?.getOptionalConfig('scaffolder');
  return {
    token: c?.getOptionalString('token')?.trim() || undefined,
    organizationId: c?.getOptionalString('organizationId')?.trim() || undefined,
    baseUrl: c?.getOptionalString('baseUrl')?.trim() || undefined,
    allowCreate: s?.getOptionalBoolean('allowCreate') ?? true,
    allowDelete: s?.getOptionalBoolean('allowDelete') ?? false,
    allowedPlanIds: s?.getOptionalStringArray('allowedPlanIds') ?? [],
    allowedRegionIds: s?.getOptionalStringArray('allowedRegionIds') ?? [],
    maxVmsPerTask: s?.getOptionalNumber('maxVmsPerTask') ?? 1,
  };
}

/** The part of the SDK client the actions use. */
export type NodeRingsClient = Pick<
  NodeRings,
  | 'virtualMachine'
  | 'dnsZone'
  | 'dnsRecord'
  | 'marketplace'
  | 'waitForVirtualMachineStatus'
>;

/** Returns the SDK client for the actions. */
export type NodeRingsClientFactory = () => NodeRingsClient;

/** The default client factory: one SDK client per call, built from config. */
export function defaultClientFactory(
  cfg: NodeRingsScaffolderConfig,
): NodeRingsClientFactory {
  let client: NodeRings | undefined;
  return () => {
    if (!cfg.token) {
      throw new Error(
        'The NodeRings scaffolder actions are not configured: set noderings.token',
      );
    }
    client ??= new NodeRings({
      token: cfg.token,
      organizationId: cfg.organizationId,
      baseURL: cfg.baseUrl,
      userAgent: `backstage-plugin-scaffolder-noderings/${version}`,
    });
    return client;
  };
}

/** Options shared by the action factories. */
export interface NodeRingsActionOptions {
  config: NodeRingsScaffolderConfig;
  /** Override the SDK client, for tests. */
  clientFactory?: NodeRingsClientFactory;
}

export function clientOf(o: NodeRingsActionOptions): NodeRingsClientFactory {
  return o.clientFactory ?? defaultClientFactory(o.config);
}
