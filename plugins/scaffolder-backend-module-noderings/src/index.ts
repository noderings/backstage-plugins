/**
 * NodeRings actions for the Backstage scaffolder.
 *
 * @packageDocumentation
 */

export { nodeRingsScaffolderModule as default } from './module';
export { createNodeRingsVmCreateAction } from './actions/createVm';
export { createNodeRingsVmDeleteAction } from './actions/deleteVm';
export {
  createNodeRingsDnsRecordUpsertAction,
  DNS_RECORD_TYPES,
} from './actions/upsertDnsRecord';
export {
  readScaffolderConfig,
  type NodeRingsScaffolderConfig,
  type NodeRingsActionOptions,
  type NodeRingsClient,
  type NodeRingsClientFactory,
} from './config';
