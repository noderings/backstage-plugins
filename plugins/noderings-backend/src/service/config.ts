import { RootConfigService } from '@backstage/backend-plugin-api';

/** The `noderings` config the backend plugin reads. */
export interface NodeRingsBackendConfig {
  token?: string;
  organizationId?: string;
  baseUrl?: string;
  cacheTtlSeconds: number;
  allowPowerActions: boolean;
}

export function readBackendConfig(
  config: RootConfigService,
): NodeRingsBackendConfig {
  const c = config.getOptionalConfig('noderings');
  return {
    token: c?.getOptionalString('token')?.trim() || undefined,
    organizationId: c?.getOptionalString('organizationId')?.trim() || undefined,
    baseUrl: c?.getOptionalString('baseUrl')?.trim() || undefined,
    cacheTtlSeconds: c?.getOptionalNumber('cacheTtlSeconds') ?? 60,
    allowPowerActions: c?.getOptionalBoolean('allowPowerActions') ?? false,
  };
}
