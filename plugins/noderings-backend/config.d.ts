export interface Config {
  /** Configuration of the NodeRings Backstage plugins. */
  noderings?: {
    /**
     * A NodeRings service account token. Only the backend reads it.
     * @visibility secret
     */
    token?: string;
    /** Send every request in this organization (the X-Organization-ID header). */
    organizationId?: string;
    /** Another API endpoint. Default https://api.noderings.com */
    baseUrl?: string;
    /** How long the virtual machine list of an entity is cached, in seconds. Default 60. */
    cacheTtlSeconds?: number;
    /** Allow start, stop and restart from the entity page. Default false. */
    allowPowerActions?: boolean;
    /** Settings of the scaffolder module. */
    scaffolder?: {
      /** Register noderings:vm:create. Default true. */
      allowCreate?: boolean;
      /** Register noderings:vm:delete. Default false. */
      allowDelete?: boolean;
      /** Plans noderings:vm:create may order. Empty means any. */
      allowedPlanIds?: string[];
      /** Regions noderings:vm:create may use. Empty means any. */
      allowedRegionIds?: string[];
      /** Most virtual machines one task may create. Default 1. */
      maxVmsPerTask?: number;
    };
  };
}
