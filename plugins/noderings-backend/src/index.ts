/**
 * The NodeRings backend plugin for Backstage.
 *
 * @packageDocumentation
 */

export { nodeRingsPlugin as default } from './plugin';
export {
  DefaultNodeRingsService,
  nodeRingsServiceRef,
  type DefaultNodeRingsServiceOptions,
  type NodeRingsService,
} from './service/NodeRingsService';
export {
  readBackendConfig,
  type NodeRingsBackendConfig,
} from './service/config';
